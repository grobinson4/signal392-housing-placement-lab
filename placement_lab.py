"""Synthetic-only Direct Lease screening lab. Not a FEMA eligibility/inspection system."""
import csv, hashlib, json, math, platform, random, sqlite3, statistics, time
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).parent
SEED=392
ASOF=1_000_000 # synthetic clock in minutes
TTL=24*60
VERSION="demo-rules-2026-12-16-v1"
def canonical(o): return json.dumps(o,sort_keys=True,separators=(",",":"))
def digest(o): return hashlib.sha256(canonical(o).encode()).hexdigest()
def make_property(i,rng):
    region="DR-A" if i%5 else "DR-B"
    access=rng.choice(["verified","unknown","absent","verified","absent"])
    fmr=rng.choice([1100,1400,1700])
    # synthetic approval limits; no authority or actual HUD FMR data is implied.
    limit=fmr*(2 if i%7 else 1)
    return dict(id=f"U{i:04}",region=region,source="feed-a" if i%2 else "feed-b",
      version=2, updated=ASOF-rng.randrange(0,2000), vacancy=rng.random()>.15,
      program_ok=rng.random()>.17, ia_area=rng.random()>.12,
      inspection=rng.choice(["recorded_pass","recorded_pass","recorded_pass","pending","failed"]),
      accessibility=access, bedrooms=rng.choice([1,2,3,4]),
      pet_ok=rng.random()>.25, rent=rng.randint(900,3500), fmr=fmr,
      approved_limit=limit, approval_ref=f"SYN-RENT-{i}" if limit>fmr else "base-fmr",
      x=rng.randint(0,40),y=rng.randint(0,40),school=rng.choice(["S1","S2","S3"]))
def encode(p):
    # two intentionally different connector payload shapes
    if p["source"]=="feed-a": return {"channel":"feed-a","listing":p}
    return {"channel":"feed-b","record":{"unitKey":p["id"],"revision":p["version"],
      "availability":p["vacancy"],"metadata":{k:v for k,v in p.items() if k not in ("id","version","vacancy")}}}
def decode(e):
    if e["channel"]=="feed-a": p=dict(e["listing"])
    elif e["channel"]=="feed-b":
        r=e["record"]; p={**r["metadata"],"id":r["unitKey"],"version":r["revision"],"vacancy":r["availability"]}
    else: raise ValueError("unsupported source")
    if p["source"]!=e["channel"] or p["version"]<1 or p["updated"]>ASOF or not 1<=p["bedrooms"]<=5: raise ValueError("invalid record")
    if type(p["vacancy"]) is not bool or p["accessibility"] not in ["verified","absent","unknown"]: raise ValueError("invalid state")
    return p
def ingest(events):
    unique={}; versions={}; duplicate=0; stale=0; conflicts=set(); quarantine=0
    for e in events:
        try: p=decode(e)
        except (KeyError,TypeError,ValueError): quarantine+=1; continue
        key=(p["region"],p["id"]); vk=(key,p["version"]); h=digest(p)
        if vk in versions:
            if versions[vk]!=h: conflicts.add(key)
            else: duplicate+=1
            continue
        versions[vk]=h
        if key not in unique or p["version"]>unique[key]["version"]: unique[key]=p
        else: stale+=1
    # Any same-version conflicting record is quarantined pending review.
    for key in conflicts: unique.pop(key,None)
    return sorted(unique.values(),key=lambda p:(p["region"],p["id"])),dict(records=len(unique),exact_replays=duplicate,conflicting_units=len(conflicts),invalid_events=quarantine)
def fixtures():
    r=random.Random(SEED)
    props=[make_property(i,r) for i in range(1000)]
    events=[encode(p) for p in props]
    for p in props[:100]: events.append(encode(p))
    for p in props[100:200]: events.append(encode({**p,"version":1,"vacancy":not p["vacancy"]}))
    # deliberately conflicting and malformed *extra* units, excluded
    a={**props[0],"id":"CONFLICT","version":1}; events += [encode(a), encode({**a,"vacancy":not a["vacancy"]}), {"channel":"unmapped"}]
    r.shuffle(events)
    cases=[]
    for i in range(100):
        cases.append(dict(id=f"H{i:03}",region="DR-A" if i%5 else "DR-B",beds=r.randint(1,4),
          needs_access=i%3==0, pet=i%4==0, school=r.choice(["S1","S2","S3"]),
          dx=r.randint(0,40),dy=r.randint(0,40),hx=r.randint(0,40),hy=r.randint(0,40),
          reserve_access=True))
    # In this test all regions are assumed to have pending accessibility demand. Two impossible cases verify abstention.
    cases[-1]={**cases[-1],"beds":5}
    cases[-2]={**cases[-2],"region":"DR-NONE"}
    return events,cases
def reject(p,c):
    checks=[(p["region"]!=c["region"],"outside authorized incident"),
      (not p["vacancy"],"not vacant"),(ASOF-p["updated"]>TTL,"stale vacancy"),
      (not p["program_ok"],"direct lease program restriction"),(not p["ia_area"],"outside approved IA area"),
      (p["inspection"]!="recorded_pass","inspection evidence pending/failed"),
      (p["rent"]>p["approved_limit"] or not p["approval_ref"],"rent approval missing/exceeded"),
      (p["bedrooms"]<c["beds"],"bedroom requirement not met"),
      (c["pet"] and not p["pet_ok"],"pet requirement not met"),
      (c["needs_access"] and p["accessibility"]!="verified","accessibility evidence absent/unknown"),
      (not c["needs_access"] and c["reserve_access"] and p["accessibility"]=="verified","accessible unit reserved")]
    return [why for fail,why in checks if fail]
def rank(p,c):
    # Manhattan distances on fictional Cartesian coordinates; not real driving time.
    d_work=abs(p["x"]-c["dx"])+abs(p["y"]-c["dy"])
    d_medical=abs(p["x"]-c["hx"])+abs(p["y"]-c["hy"])
    score=2*d_work+3*d_medical+15*(p["school"]!=c["school"])+p["rent"]//100
    return score,dict(work_distance_units=d_work,medical_distance_units=d_medical,
        school_mismatch=int(p["school"]!=c["school"]),rent_points=p["rent"]//100)
def screen(props,c):
    eligible=[]; reasons=Counter()
    for p in props:
        fail=reject(p,c)
        if fail:
            reasons.update(fail)
            continue
        score, detail=rank(p,c)
        eligible.append({"property_id":p["id"],"score":score,"explanation":detail,
           "source":p["source"],"source_version":p["version"],"freshness_minutes":ASOF-p["updated"],
           "accessibility_evidence":p["accessibility"],"rent_approval_ref":p["approval_ref"]})
    eligible.sort(key=lambda x:(x["score"],x["property_id"]))
    return eligible,reasons
def sql_oracle(props,c,db):
    # Separate relational implementation; no call to reject(), rank() or screen().
    query="""SELECT id, 2*(abs(x-:dx)+abs(y-:dy))+3*(abs(x-:hx)+abs(y-:hy))
      + CASE WHEN school=:school THEN 0 ELSE 15 END + CAST(rent/100 AS INTEGER) AS cost
      FROM properties WHERE region=:region AND vacancy=1 AND updated>=:min_update
      AND program_ok=1 AND ia_area=1 AND inspection='recorded_pass'
      AND rent<=approved_limit AND length(approval_ref)>0 AND bedrooms>=:beds
      AND (:pet=0 OR pet_ok=1)
      AND (:needs_access=0 OR accessibility='verified')
      AND (:needs_access=1 OR :reserve_access=0 OR accessibility!='verified')
      ORDER BY cost,id"""
    return db.execute(query,{**c,"min_update":ASOF-TTL}).fetchall()
def make_db(props):
    db=sqlite3.connect(":memory:")
    keys=list(props[0]); db.execute("CREATE TABLE properties ("+",".join(k+" "+("INTEGER" if type(props[0][k]) in (int,bool) else "TEXT") for k in keys)+")")
    db.executemany("INSERT INTO properties VALUES ("+",".join("?" for _ in keys)+")",[[p[k] for k in keys] for p in props])
    return db
def main():
    events,cases=fixtures()
    t=time.perf_counter(); props,stats=ingest(events); ingest_ms=(time.perf_counter()-t)*1000
    # fixed test oracle for fixture outcomes
    assert len(events)==1203 and len(props)==1000, (len(events),len(props))
    assert stats["exact_replays"]==100 and stats["conflicting_units"]==1 and stats["invalid_events"]==1
    rev,revstats=ingest(list(reversed(events))); assert digest(props)==digest(rev) and stats==revstats
    db=make_db(props); times=[]; audits=[]; reason_tot=Counter(); total=0; mismatches=0; violations=0; abstain=0
    for c in cases:
        t=time.perf_counter(); eligible,reasons=screen(props,c); times.append((time.perf_counter()-t)*1000)
        expected=sql_oracle(props,c,db); actual=[(x["property_id"],x["score"]) for x in eligible]
        if expected!=actual: mismatches+=1
        # explicit invariant check against source fixture, independent of ranking
        index={p["id"]:p for p in props}
        for x in eligible:
            p=index[x["property_id"]]
            if not (p["vacancy"] and p["updated"]>=ASOF-TTL and p["region"]==c["region"] and
                (not c["needs_access"] or p["accessibility"]=="verified") and
                (c["needs_access"] or not c["reserve_access"] or p["accessibility"]!="verified")): violations+=1
        if not eligible: abstain+=1
        total+=len(eligible); reason_tot.update(reasons)
        audit=dict(case_id=c["id"],region=c["region"],rule_version=VERSION,input_hash=digest(c),
          inventory_hash=digest(props),eligible_count=len(eligible),recommended_for_review=eligible[:3],
          rejection_counts=dict(reasons),status="REVIEW_REQUIRED" if eligible else "NO_MATCH_REVIEW_REQUIRED")
        audit["audit_sha256"]=digest(audit); audits.append(audit)
    assert mismatches==0 and violations==0 and abstain>=2
    assert all(a["audit_sha256"]==digest({k:v for k,v in a.items() if k!="audit_sha256"}) for a in audits)
    assert audits[-1]["eligible_count"]==audits[-2]["eligible_count"]==0
    # Explicit challenge tests: one at a time and assert blocked; positive control then isolation.
    base=dict(id="EDGE",region="DR-A",source="feed-a",version=2,updated=ASOF-1,vacancy=True,program_ok=True,ia_area=True,
       inspection="recorded_pass",accessibility="verified",bedrooms=3,pet_ok=True,rent=1200,fmr=1200,
       approved_limit=1200,approval_ref="base-fmr",x=1,y=1,school="S1")
    case=dict(id="EDGE-H",region="DR-A",beds=2,needs_access=True,pet=True,school="S1",dx=2,dy=2,hx=3,hy=3,reserve_access=True)
    tests=[]
    checks=[("positive control",{},True,case),("stale boundary +1",{"updated":ASOF-TTL-1},False,case),
      ("freshness exact boundary",{"updated":ASOF-TTL},True,case),("unavailable",{"vacancy":False},False,case),
      ("wrong incident",{"region":"DR-B"},False,case),("program excluded",{"program_ok":False},False,case),
      ("outside IA",{"ia_area":False},False,case),("inspection pending",{"inspection":"pending"},False,case),
      ("inspection failed",{"inspection":"failed"},False,case),("unknown access",{"accessibility":"unknown"},False,case),
      ("inadequate bedrooms",{"bedrooms":1},False,case),("pet restriction",{"pet_ok":False},False,case),
      ("above approved rent",{"rent":1201},False,case),("missing approval ref",{"approval_ref":""},False,case),
      ("reserve accessible inventory",{},False,{**case,"needs_access":False}),
      ("ordinary unit permitted",{"accessibility":"absent"},True,{**case,"needs_access":False}),
      ("no unneeded reserve",{},True,{**case,"needs_access":False,"reserve_access":False})]
    for name,updates,expected,cc in checks:
        p={**base,**updates}; out,_=screen([p],cc); got=bool(out)
        assert got==expected, name
        # Mutation must also agree with SQL checker on this one fixture
        testdb=make_db([p]); assert bool(sql_oracle([p],cc,testdb))==expected,name; testdb.close()
        tests.append({"test":name,"expected":expected,"observed":got,"pass":True})
    # Batch surge proxy: 1,000 sequential scans, no HTTP/parallelism/load-test claims.
    t=time.perf_counter()
    for c in cases*10: screen(props,c)
    elapsed=time.perf_counter()-t
    doc={"seed":SEED,"clock":"synthetic minutes","rule_version":VERSION,"environment":{"python":platform.python_version(),"system":platform.system(),"machine":platform.machine()},
        "input_events":len(events),"ingestion":stats,"ingestion_ms":round(ingest_ms,2),"replay_order_invariant":True,
        "households":len(cases),"property_case_pairs":len(cases)*len(props),"eligible_pairs":total,
        "nonmatch_cases":abstain,"cases_with_candidates":len(cases)-abstain,"oracle_full_order_mismatches":mismatches,
        "invariant_violations":violations,"audit_hashes_verified":len(audits),"challenge_tests_passed":len(tests),
        "latency_ms_p50":round(statistics.median(times),3),"latency_ms_p95":round(sorted(times)[math.ceil(.95*len(times))-1],3),
        "latency_ms_max":round(max(times),3),"batch_scans":1000,"batch_seconds":round(elapsed,3),"batch_scans_per_second":round(1000/elapsed,2),
        "inventory_sha256":digest(props),"logical_output_sha256":digest(audits),"reason_counts":dict(reason_tot),
        "limits":["No survivor data, live API access, computer vision, AI model, production PII, federal authorization, actual inspection or lease action.",
          "Policy flags and synthetic distance scores are illustrative, not a FEMA determination.",
          "No concurrent web load test or network/DB latency; one-process local in-memory scans. SQL oracle is separately implemented but not externally audited.",
          "Recommendations can overlap; no exclusive holds or allocation optimization implemented. Human reviewers must authorize and revalidate before lease."]}
    for n,o in [("results.json",doc),("events.json",events),("cases.json",cases),("normalized_inventory.json",props),("decision_audit.json",audits),("challenge_tests.json",tests)]:
        (ROOT/n).write_text(json.dumps(o,indent=2)+"\n")
    print(json.dumps(doc,indent=2))
if __name__=="__main__": main()
