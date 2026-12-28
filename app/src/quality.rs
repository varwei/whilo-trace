//! Time-aligned service measurements. Keep imported observations separate from live probes.
use super::{db, lock, not_sent, now_ms, Core, RoundRecord};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{net::IpAddr, process::Command, sync::Arc, time::Duration};
use tauri::State;
use whilo_trace_engine::{echo, monitor::resolve_v4, ReplyKind};

#[tauri::command(async)]
pub fn quality_targets(core: State<'_, Arc<Core>>) -> Result<Value, String> {
    let rows = lock(&core.reader).targets().map_err(db)?;
    let targets: Vec<_> = {
        let active = lock(&core.targets);
        rows.into_iter()
            .map(|row| json!({"id":row.id, "host":row.host, "active":active.contains_key(&row.id)}))
            .collect()
    };
    let simulated = core.net.simulated;
    let https = !simulated && system_curl().is_ok_and(supports_https);
    Ok(json!({"targets":targets, "simulated":simulated, "https":https}))
}

fn icmp(round: &RoundRecord) -> Value {
    let end = round.hop(round.path_len);
    let status = if round.endpoint_timeout_ttl.is_some() {
        "timeout"
    } else if not_sent(round) {
        "gap"
    } else if round.reached {
        "ok"
    } else if round.hops.iter().any(|h| h.kind == ReplyKind::Unreachable) {
        "unreachable"
    } else {
        "unknown"
    };
    let rtt = end
        .filter(|_| round.reached)
        .and_then(|h| h.rtt_us)
        .map(|us| us as f64 / 1000.);
    let path: Vec<_> = round
        .hops
        .iter()
        .take(round.path_len as usize)
        .map(|h| h.addr)
        .collect();
    json!({"ts":round.ts_ms,"status":status,"ms":rtt,"path":path,"dst":round.dst})
}

#[tauri::command(async)]
pub fn quality_read(
    core: State<'_, Arc<Core>>,
    target: i64,
    stream: String,
    minute: i64,
) -> Result<Value, String> {
    if !(900_000..=253402300739999).contains(&minute) || minute % 60000 != 0 {
        return Err("invalid_time".into());
    }
    // Include a preceding minute for changes at the left edge.
    let from = minute - 15 * 60000;
    let to = minute + 60000;
    let reader = lock(&core.reader);
    let streams = reader.quality_streams(target).map_err(db)?;
    let mut samples = Vec::new();
    if stream == "icmp" {
        let rounds = reader.load_rounds(target, from, to).map_err(db)?;
        samples.extend(rounds.iter().map(icmp));
    } else {
        let rows = reader
            .quality_window(target, &stream, from, to)
            .map_err(db)?;
        if rows.len() > 10000 {
            return Err("too_many".into());
        }
        for (ts, data) in rows {
            let mut row: Value = serde_json::from_str(&data).map_err(db)?;
            row["ts"] = json!(ts);
            samples.push(row);
        }
    }
    Ok(json!({"streams":streams,"samples":samples}))
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Observation {
    ts: i64,
    ms: Option<f64>,
    status: Option<String>,
    path: Option<Vec<Option<IpAddr>>>,
    sent: Option<u32>,
    lost: Option<u32>,
}

impl Observation {
    fn valid(&self, stream: &str, now: i64) -> bool {
        if !(900_000..=now).contains(&self.ts)
            || self.ms.is_some_and(|v| !(0.0..=600_000.).contains(&v))
        {
            return false;
        }
        match stream {
            "udp-session" => {
                self.path.is_none()
                    && self.status.is_none()
                    && matches!((self.sent,self.lost),(Some(sent),Some(lost)) if sent>0 && lost<=sent)
            }
            "tcp-path" | "udp-path" => {
                self.sent.is_none()
                    && self.lost.is_none()
                    && self
                        .path
                        .as_ref()
                        .is_some_and(|p| (1..=64).contains(&p.len()))
                    && match self.status.as_deref() {
                        Some("ok") => self.ms.is_some(),
                        Some("timeout" | "unreachable" | "unknown") => self.ms.is_none(),
                        _ => false,
                    }
            }
            _ => false,
        }
    }
}

#[tauri::command(async)]
pub fn quality_import(
    core: State<'_, Arc<Core>>,
    target: i64,
    stream: String,
    rows: Vec<Observation>,
) -> Result<(), String> {
    let now = now_ms();
    if core.net.simulated
        || !(1..=1000).contains(&rows.len())
        || !rows.iter().all(|r| r.valid(&stream, now))
    {
        return Err("invalid_data".into());
    }
    let data = rows
        .iter()
        .map(|row| Ok((row.ts, serde_json::to_string(row).map_err(db)?)))
        .collect::<Result<Vec<_>, String>>()?;
    lock(&core.store)
        .save_quality(target, &stream, &data)
        .map_err(db)
}

// curl reports cumulative seconds. Only a completed HTTPS handshake yields stage durations.
fn timings(line: &str) -> Result<Value, String> {
    let mut fields = line.split_whitespace();
    let code = fields
        .next()
        .and_then(|v| v.parse::<u16>().ok())
        .ok_or("curl")?;
    let mut times = [0.; 4];
    let mut last = 0.;
    for time in &mut times {
        let next = fields
            .next()
            .and_then(|v| v.parse::<f64>().ok())
            .ok_or("curl")?;
        if !next.is_finite() || next < last {
            return Err("curl".into());
        }
        *time = (next - last) * 1000.;
        last = next;
    }
    Ok(
        json!({"status":if code>=400 {"http_error"} else {"ok"},"code":code,
        "dns":times[0],"tcp":times[1],"tls":times[2],"wait":times[3],"ms":last*1000.}),
    )
}

fn system_curl() -> Result<Command, String> {
    #[cfg(windows)]
    let cmd = {
        use std::os::windows::process::CommandExt;
        let path = std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or("curl_missing")?);
        let mut cmd = Command::new(path.join("System32").join("curl.exe"));
        cmd.creation_flags(0x08000000);
        cmd
    };
    #[cfg(not(windows))]
    let cmd = Command::new("/usr/bin/curl");
    Ok(cmd)
}

fn supports_https(mut cmd: Command) -> bool {
    cmd.args(["-q", "--version"]).output().is_ok_and(|out| {
        out.status.success()
            && String::from_utf8_lossy(&out.stdout)
                .split_whitespace()
                .any(|token| token == "https")
    })
}

fn https(host: &str) -> Result<Value, String> {
    if host.is_empty()
        || !host
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-'))
    {
        return Err("invalid_host".into());
    }
    let format = concat!(
        "%{http_code} %{time_namelookup} %{time_connect} ",
        "%{time_appconnect} %{time_starttransfer}"
    );
    let output = system_curl()?
        .args([
            "-q",
            "--silent",
            "--head",
            "--max-time",
            "8",
            "--noproxy",
            "*",
        ])
        .args(["--output", if cfg!(windows) { "NUL" } else { "/dev/null" }])
        .args(["--write-out", format])
        .arg(format!("https://{host}/"))
        .output()
        .map_err(|_| "curl_missing")?;
    match output.status.code() {
        Some(0) => timings(&String::from_utf8_lossy(&output.stdout)),
        Some(28) => Ok(json!({"status":"timeout"})),
        code => Ok(json!({"status":"error","curl":code})),
    }
}

#[tauri::command]
pub async fn quality_collect(
    core: State<'_, Arc<Core>>,
    target: i64,
    protocol: String,
    port: u16,
) -> Result<String, String> {
    if core.net.simulated {
        return Err("simulated".into());
    }
    let host = lock(&core.targets)
        .get(&target)
        .ok_or("inactive")?
        .host
        .clone();
    let store = core.store.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let ts = now_ms();
        let (stream, value) = measure(&host, protocol, port)?;
        lock(&store)
            .save_quality(target, &stream, &[(ts, value.to_string())])
            .map_err(db)?;
        Ok(stream)
    })
    .await
    .map_err(super::io)?
}

fn measure(host: &str, protocol: String, port: u16) -> Result<(String, Value), String> {
    let (stream, value) = if protocol == "https" {
        (protocol, https(host)?)
    } else {
        let transport = match protocol.as_str() {
            "tcp" => echo::Transport::Tcp,
            "udp" => echo::Transport::Udp,
            _ => return Err("protocol".into()),
        };
        if port == 0 {
            return Err("port".into());
        }
        let stream = format!("{protocol}-echo:{port}");
        let Ok(ip) = resolve_v4(host) else {
            return Ok((stream, json!({"status":"dns_error"})));
        };
        let peer = std::net::SocketAddrV4::new(ip, port);
        use std::io::ErrorKind;
        let sample = match echo::measure(transport, peer, Duration::from_secs(2)) {
            Ok(d) => json!({"status":"ok","ms":d.as_secs_f64()*1000.,"dst":ip}),
            Err(e) if matches!(e.kind(), ErrorKind::TimedOut | ErrorKind::WouldBlock) => {
                json!({"status":"timeout","dst":ip})
            }
            Err(e) if e.kind() == ErrorKind::InvalidInput => return Err("invalid_endpoint".into()),
            Err(_) => json!({"status":"error","dst":ip}),
        };
        (stream, sample)
    };
    Ok((stream, value))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn missing_curl_disables_https() {
        assert!(!supports_https(Command::new(
            std::env::temp_dir().join("missing-curl/cli")
        )));
    }

    #[test]
    fn silent_router_does_not_override_destination() {
        use whilo_trace_engine::HopSample;
        let dst = "192.0.2.1".parse().unwrap();
        let mut round = RoundRecord {
            endpoint_timeout_ttl: None,
            ts_ms: 1,
            probe: Default::default(),
            dst,
            path_len: 2,
            reached: true,
            hops: vec![
                HopSample::lost(1, ReplyKind::Timeout),
                HopSample {
                    ttl: 2,
                    kind: ReplyKind::Echo,
                    addr: Some(dst),
                    rtt_us: Some(1500),
                },
            ],
        };
        let row = icmp(&round);
        assert_eq!(row["status"], "ok");
        assert_eq!(row["ms"], 1.5);
        assert!(row["path"][0].is_null());
        round.reached = false;
        round.hops[1] = HopSample::lost(2, ReplyKind::Timeout);
        assert_eq!(icmp(&round)["status"], "unknown");
        round.endpoint_timeout_ttl = Some(2);
        assert_eq!(icmp(&round)["status"], "timeout");
        round.endpoint_timeout_ttl = None;
        round
            .hops
            .fill_with(|| HopSample::lost(1, ReplyKind::Error));
        assert_eq!(icmp(&round)["status"], "gap");
    }
    #[test]
    fn phases_are_deltas_and_first_byte_is_cumulative() {
        let v = timings("503 0.001 0.003 0.008 0.020").unwrap();
        assert_eq!(v["status"], "http_error");
        assert_eq!(v["ms"], 20.);
        assert_eq!(v["tls"], 5.);
        assert_eq!(v["wait"], 12.);
        assert!(timings("200 0.4 0.2 0.3 0.4").is_err());
    }

    #[test]
    fn session_counts_cannot_be_echo_timeouts() {
        let mut row: Observation =
            serde_json::from_value(json!({"ts":1000000,"sent":20,"lost":1})).unwrap();
        assert!(row.valid("udp-session", 1000000));
        assert!(!row.valid("udp-path", 1000000));
        row.lost = Some(21);
        assert!(!row.valid("udp-session", 1000000));
    }
}
