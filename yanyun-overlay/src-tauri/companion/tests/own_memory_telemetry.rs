//! Research-only integration test: read a deliberately exposed, fixed-size
//! synthetic telemetry record from our own child test process. This code is
//! not linked into the Companion executable and accepts no external PID/address.
const MAGIC:u32=0x594E544D;
const WORDS:usize=8;
const LEN:usize=WORDS*4;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
struct Sample { seq:u32, boss:u32, hp_permille:u32, cue:u32, phase:u32 }
fn decode(bytes:&[u8])->Option<Sample>{
    if bytes.len()!=LEN{return None}
    let mut words=[0u32;WORDS];
    for (w,b) in words.iter_mut().zip(bytes.chunks_exact(4)){
        *w=u32::from_le_bytes(b.try_into().ok()?);
    }
    if words[0]!=MAGIC||words[1]!=1||words[2]==0||words[2]!=words[7]||
       words[3]>2||words[4]>1000||words[5]>3||words[6]>2{return None}
    Some(Sample{seq:words[2],boss:words[3],hp_permille:words[4],cue:words[5],phase:words[6]})
}
fn wire(s:Sample)->[u8;LEN]{
    let mut b=[0u8;LEN];
    for (dst,w) in b.chunks_exact_mut(4).zip([MAGIC,1,s.seq,s.boss,s.hp_permille,s.cue,s.phase,s.seq]){
        dst.copy_from_slice(&w.to_le_bytes());
    }
    b
}
fn fixture_samples()->[Sample;6]{
    [Sample{seq:1,boss:1,hp_permille:1000,cue:0,phase:0},
     Sample{seq:2,boss:1,hp_permille:780,cue:1,phase:0},
     Sample{seq:3,boss:1,hp_permille:500,cue:2,phase:1},
     Sample{seq:4,boss:1,hp_permille:500,cue:0,phase:1},
     Sample{seq:5,boss:1,hp_permille:0,cue:0,phase:2},
     Sample{seq:6,boss:2,hp_permille:1000,cue:0,phase:0}]
}
#[test]
fn validates_only_the_fixture_schema(){
    let s=fixture_samples()[2];let good=wire(s);assert_eq!(decode(&good),Some(s));
    assert_eq!(decode(&good[..LEN-1]),None);
    for i in [0,1,2,3,4,5,6,7]{
        let mut bad=good;bad[i*4..i*4+4].copy_from_slice(&u32::MAX.to_le_bytes());
        assert_eq!(decode(&bad),None);
    }
    let mut torn=good;torn[28..32].copy_from_slice(&9u32.to_le_bytes());
    assert_eq!(decode(&torn),None);
}
#[cfg(windows)]
mod windows_fixture {
    use super::*;
    use std::{ffi::c_void,io::{self,BufRead,BufReader,Write},process::{Child,Command,Stdio},sync::mpsc,time::{Duration,Instant}};
    type Handle=*mut c_void;
    const PROCESS_VM_READ:u32=0x0010;
    // Minimum required access; no debug privilege, writes, injection, scanning,
    // game process selection or arbitrary PID/address input.
    #[link(name="kernel32")]
    extern "system" {
        fn OpenProcess(access:u32,inherit:i32,pid:u32)->Handle;
        fn ReadProcessMemory(h:Handle,addr:*const c_void,buf:*mut c_void,len:usize,n:*mut usize)->i32;
        fn CloseHandle(h:Handle)->i32;
    }
    struct Reader(Handle);
    impl Drop for Reader {fn drop(&mut self){unsafe{CloseHandle(self.0);}}}
    impl Reader {
        fn for_own_child(child:&Child)->io::Result<Self>{
            let h=unsafe{OpenProcess(PROCESS_VM_READ,0,child.id())};
            if h.is_null(){return Err(io::Error::last_os_error())}
            Ok(Self(h))
        }
        fn read_fixture(&self,address:usize)->io::Result<Sample>{
            let mut raw=[0u8;LEN];let mut count=0;
            let ok=unsafe{ReadProcessMemory(self.0,address as *const c_void,raw.as_mut_ptr().cast(),LEN,&mut count)};
            if ok==0{return Err(io::Error::last_os_error())}
            if count!=LEN{return Err(io::Error::new(io::ErrorKind::UnexpectedEof,"partial fixture record"))}
            decode(&raw).ok_or_else(||io::Error::new(io::ErrorKind::InvalidData,"unsupported/torn fixture"))
        }
    }
    struct Guard(Child);
    impl Drop for Guard{fn drop(&mut self){let _=self.0.kill();let _=self.0.wait();}}
    #[test]
    fn child_fixture(){
        if std::env::var_os("YANYUN_OWN_TELEMETRY_CHILD").is_none(){return}
        let mut data=Box::new([0u8;LEN]);
        let address=data.as_ptr() as usize;
        println!("OWN_FIXTURE_ADDRESS {address}");
        io::stdout().flush().unwrap();
        let stdin=io::stdin();
        for (i,s) in fixture_samples().into_iter().enumerate(){
            *data=wire(s);std::hint::black_box(&*data);
            println!("OWN_FIXTURE_READY {}",i+1);io::stdout().flush().unwrap();
            let mut cmd=String::new();if stdin.read_line(&mut cmd).unwrap()==0{return}
            assert_eq!(cmd.trim(),"next");
        }
        std::hint::black_box(&*data);
    }
    fn marker(rx:&mpsc::Receiver<String>,prefix:&str)->String{
        let deadline=Instant::now()+Duration::from_secs(10);
        loop{
            let line=rx.recv_timeout(deadline.saturating_duration_since(Instant::now())).expect("own fixture marker timed out");
            if let Some((_,v))=line.split_once(prefix){return v.trim().to_owned()}
        }
    }
    #[test]
    fn read_only_memory_round_trip_on_own_child(){
        let mut child=Guard(Command::new(std::env::current_exe().unwrap())
          .args(["--exact","windows_fixture::child_fixture","--nocapture"])
          .env("YANYUN_OWN_TELEMETRY_CHILD","1").stdin(Stdio::piped()).stdout(Stdio::piped())
          .spawn().unwrap());
        let stdout=child.0.stdout.take().unwrap();
        let (tx,rx)=mpsc::channel();
        let monitor=std::thread::spawn(move||{
            for line in BufReader::new(stdout).lines(){match line{Ok(s)=>{if tx.send(s).is_err(){break}},Err(_)=>break}}
        });
        let address:usize=marker(&rx,"OWN_FIXTURE_ADDRESS ").parse().unwrap();
        let reader=Reader::for_own_child(&child.0).expect("read-only access to owned test process");
        let mut stdin=child.0.stdin.take().unwrap();
        let mut cost=Duration::ZERO;
        for expected in fixture_samples(){
            assert_eq!(marker(&rx,"OWN_FIXTURE_READY ").parse::<u32>().unwrap(),expected.seq);
            let start=Instant::now();
            let observed=reader.read_fixture(address).unwrap();cost+=start.elapsed();
            assert_eq!(observed,expected);
            writeln!(stdin,"next").unwrap();stdin.flush().unwrap();
        }
        drop(stdin);
        assert!(child.0.wait().unwrap().success());
        monitor.join().unwrap();
        assert!(reader.read_fixture(address).is_err(),"exited child cannot provide fresh telemetry");
        println!("Read-only own-fixture round trip: 6/6 complete records, total read/decode {:?}",cost);
    }
}
