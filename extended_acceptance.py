"""Independent local acceptance: synthetic scale, durable SQLite holds, crash recovery.
No connection to website state, live listings, or a federal system."""
import concurrent.futures as cf, json, os, random, sqlite3, statistics, subprocess, sys, tempfile, threading, time
from pathlib import Path
import placement_lab as lab
ROOT=Path(__file__).parent
def connect(path):
    db=sqlite3.connect(path, timeout=10, isolation_level=None)
    db.execute("PRAGMA busy_timeout=10000")
    return db
def init(path):
    with connect(path) as db:
        db.executescript("""PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
        CREATE TABLE units(id TEXT PRIMARY KEY, revision INTEGER NOT NULL, available INTEGER NOT NULL);
        CREATE TABLE holds(unit TEXT PRIMARY KEY, case_id TEXT NOT NULL, expires INTEGER NOT NULL, revision INTEGER NOT NULL);
        CREATE TABLE requests(request_id TEXT PRIMARY KEY, unit TEXT NOT NULL, case_id TEXT NOT NULL, revision INTEGER NOT NULL, outcome TEXT NOT NULL);
        INSERT INTO units VALUES ('U-TEST',2,1);""")
def claim(path,unit,case,revision,key,now=100,crash=None):
    db=connect(path)
    try:
        db.execute("BEGIN IMMEDIATE")
        existing=db.execute("SELECT unit,case_id,revision,outcome FROM requests WHERE request_id=?",(key,)).fetchone()
        if existing:
            result=existing[3] if existing[:3]==(unit,case,revision) else 'IDEMPOTENCY_CONFLICT'
            db.commit();return result
        p=db.execute("SELECT revision,available FROM units WHERE id=?",(unit,)).fetchone()
        db.execute("DELETE FROM holds WHERE expires<=?",(now,))
        hold=db.execute("SELECT case_id FROM holds WHERE unit=?",(unit,)).fetchone()
        if p!=(revision,1): result='REVALIDATION_FAILED'
        elif hold: result='HOLD_CONFLICT'
        else:
            db.execute("INSERT INTO holds VALUES (?,?,?,?)",(unit,case,now+15,revision));result='HELD'
        db.execute("INSERT INTO requests VALUES (?,?,?,?,?)",(key,unit,case,revision,result))
        if crash=='before': os._exit(71)
        db.commit()
        if crash=='after': os._exit(72)
        return result
    finally: db.close()
def counts(path):
    with connect(path) as d:return d.execute("SELECT count(*) FROM holds").fetchone()[0],d.execute("SELECT count(*) FROM requests").fetchone()[0]
def run():
    tests=[]
    def checked(name):tests.append(name)
    with tempfile.TemporaryDirectory() as temp:
        p=Path(temp)/'holds.db';init(p)
        gate=threading.Barrier(16)
        def task(i): gate.wait();return i,claim(p,'U-TEST',f'C{i}',2,f'REQ{i}')
        with cf.ThreadPoolExecutor(max_workers=16) as ex: outcomes=list(ex.map(task,range(16)))
        winners=[i for i,v in outcomes if v=='HELD']; assert len(winners)==1 and sum(v=='HOLD_CONFLICT' for _,v in outcomes)==15 and counts(p)==(1,16)
        checked('16 concurrent independent SQLite connections: exactly one hold, 15 conflicts')
        winner=winners[0];assert claim(p,'U-TEST',f'C{winner}',2,f'REQ{winner}')=='HELD' and counts(p)==(1,16)
        checked('Retry same idempotency key does not duplicate hold or request')
        assert claim(p,'U-TEST','OTHER',2,f'REQ{winner}')=='IDEMPOTENCY_CONFLICT';checked('Changed request payload rejected')
        assert claim(p,'U-TEST','STALE',1,'STALE')=='REVALIDATION_FAILED';checked('Stale inventory revision rejected')
        assert claim(p,'U-TEST','AFTER-EXPIRY',2,'EXPIRED',now=115)=='HELD' and counts(p)[0]==1;checked('Hold expiry allows a new exclusive claim')
        with connect(p) as db: db.execute("UPDATE units SET available=0,revision=3 WHERE id='U-TEST'")
        assert claim(p,'U-TEST','NEW',3,'WITHDRAW',now=130)=='REVALIDATION_FAILED';checked('Withdrawn property cannot be held')
        for boundary,code,expected in [('before',71,(0,0)),('after',72,(1,1))]:
            b=Path(temp)/(boundary+'.db');init(b)
            child=subprocess.run([sys.executable,__file__,'crash',str(b),boundary]);assert child.returncode==code
            assert counts(b)==expected,(boundary,counts(b));assert claim(b,'U-TEST','CRASH',2,'CRASH')=='HELD';assert counts(b)==(1,1)
            checked(f'Process exit {boundary} commit: restart and retry yields one durable hold')
    rng=random.Random(lab.SEED+1);props=[lab.make_property(i,rng) for i in range(10000)]
    _,base=lab.fixtures(); cases=[{**base[i%len(base)],'id':f'SURGE-{i:03}'} for i in range(250)]
    db=lab.make_db(props);timings=[];pairs=0;mismatch=0;t=time.perf_counter()
    for c in cases:
        start=time.perf_counter();actual,_=lab.screen(props,c);timings.append((time.perf_counter()-start)*1000)
        expected=lab.sql_oracle(props,c,db);pairs+=len(actual);mismatch+=expected!=[(a['property_id'],a['score']) for a in actual]
    elapsed=time.perf_counter()-t;db.close();assert mismatch==0
    checked('10,000 x 250 full ordered lists reconcile with independent SQL oracle')
    result={'synthetic_only':True,'environment':{'python':sys.version.split()[0],'sqlite':sqlite3.sqlite_version},'tests_passed':len(tests),'tests_failed':0,'tests':tests,'concurrent_hold_attempts':16,'successful_holds':1,'conflicts':15,'scale':{'units':len(props),'cases':len(cases),'comparisons':len(props)*len(cases),'candidate_pairs':pairs,'full_order_mismatches':mismatch,'screen_p50_ms':round(statistics.median(timings),2),'screen_p95_ms':round(sorted(timings)[int(.95*len(timings))-1],2),'screen_and_oracle_seconds':round(elapsed,2)},'limitations':['Local SQLite reference experiment, not a production reservation service or part of the public browser application.','Scale test sequential and synthetic; no network, cloud, PII, real users or production SLA.','Crash exits tested before and after commit, not all possible failures.']}
    (ROOT/'extended_results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='crash':claim(sys.argv[2],'U-TEST','CRASH',2,'CRASH',crash=sys.argv[3])
    else:run()
