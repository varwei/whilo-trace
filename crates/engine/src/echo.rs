//! One application-level round trip to a cooperating echo service (RFC 862).
//! No inferred hops: an incomplete exchange is not evidence of path loss.

use serde::Deserialize;
use std::io::{self, Read, Write};
use std::net::{Ipv4Addr, SocketAddrV4, TcpStream, UdpSocket};
use std::time::{Duration, Instant};

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Transport {
    Tcp,
    Udp,
}

fn remaining(deadline: Instant) -> io::Result<Duration> {
    let left = deadline.saturating_duration_since(Instant::now());
    if left.is_zero() {
        return Err(io::ErrorKind::TimedOut.into());
    }
    Ok(left)
}

/// Includes connection setup for TCP. Resolve the host before starting the clock.
pub fn measure(protocol: Transport, peer: SocketAddrV4, timeout: Duration) -> io::Result<Duration> {
    let ip = peer.ip();
    if peer.port() == 0 || ip.is_unspecified() || ip.is_multicast() || ip.is_broadcast() {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let request = format!("Whilo Trace echo {}\n", crate::now_ms());
    let mut reply = [0; 64];
    let start = Instant::now();
    let deadline = start
        .checked_add(timeout)
        .ok_or(io::ErrorKind::InvalidInput)?;
    let count = match protocol {
        Transport::Tcp => {
            let mut stream = TcpStream::connect_timeout(&peer.into(), remaining(deadline)?)?;
            stream.set_write_timeout(Some(remaining(deadline)?))?;
            stream.write_all(request.as_bytes())?;
            // A TCP response can span multiple reads. Never restart the total timeout.
            let mut filled = 0;
            while filled < request.len() {
                stream.set_read_timeout(Some(remaining(deadline)?))?;
                let n = stream.read(&mut reply[filled..request.len()])?;
                if n == 0 {
                    return Err(io::ErrorKind::UnexpectedEof.into());
                }
                filled += n;
            }
            filled
        }
        Transport::Udp => {
            let socket = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0))?;
            socket.connect(peer)?;
            socket.set_write_timeout(Some(remaining(deadline)?))?;
            socket.send(request.as_bytes())?;
            socket.set_read_timeout(Some(remaining(deadline)?))?;
            socket.recv(&mut reply)?
        }
    };
    let elapsed = start.elapsed();
    if elapsed > timeout {
        return Err(io::ErrorKind::TimedOut.into());
    }
    if &reply[..count] != request.as_bytes() {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "echo mismatch"));
    }
    Ok(elapsed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::TcpListener;
    use std::thread;

    const LOCAL: Ipv4Addr = Ipv4Addr::LOCALHOST;
    const LIMIT: Duration = Duration::from_secs(2);

    #[test]
    fn tcp_echo_across_reads() {
        let listener = TcpListener::bind((LOCAL, 0)).unwrap();
        let peer = SocketAddrV4::new(LOCAL, listener.local_addr().unwrap().port());
        let server = thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            stream.set_read_timeout(Some(LIMIT)).unwrap();
            let mut byte = [0];
            loop {
                stream.read_exact(&mut byte).unwrap();
                stream.write_all(&byte).unwrap();
                if byte[0] == b'\n' {
                    break;
                }
            }
        });
        assert!(measure(Transport::Tcp, peer, LIMIT).is_ok());
        server.join().unwrap();
    }

    #[test]
    fn udp_requires_matching_reply_and_times_out_on_silence() {
        let socket = UdpSocket::bind((LOCAL, 0)).unwrap();
        socket.set_read_timeout(Some(LIMIT)).unwrap();
        let peer = SocketAddrV4::new(LOCAL, socket.local_addr().unwrap().port());
        let server = thread::spawn(move || {
            let mut buf = [0; 64];
            for corrupt in [false, true] {
                let (count, addr) = socket.recv_from(&mut buf).unwrap();
                if corrupt {
                    buf[0] ^= 1;
                }
                socket.send_to(&buf[..count], addr).unwrap();
            }
            socket
        });
        assert!(measure(Transport::Udp, peer, LIMIT).is_ok());
        assert_eq!(
            measure(Transport::Udp, peer, LIMIT).unwrap_err().kind(),
            io::ErrorKind::InvalidData
        );
        let _silent = server.join().unwrap();
        let error = measure(Transport::Udp, peer, Duration::from_millis(50)).unwrap_err();
        assert!(matches!(
            error.kind(),
            io::ErrorKind::TimedOut | io::ErrorKind::WouldBlock
        ));
    }
}
