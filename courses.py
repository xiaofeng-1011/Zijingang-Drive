"""Compile the five reviewed campus polylines, keeping every vertex in order."""
from pathlib import Path
import math
import json

ROOT = Path(__file__).resolve().parent


def compile_course(spec):
    pts = spec.pop("pts")
    turns, at, prev = [], 0, None
    for a,b in zip(pts,pts[1:]):
        length = math.dist(a,b)
        assert length > .1
        angle = math.degrees(math.atan2(b[0]-a[0], a[1]-b[1]))
        if prev is not None:
            delta = (angle-prev+180)%360-180
            if abs(delta)>4:
                if turns and at-turns[-1][0]<19 and delta*turns[-1][1]>0:
                    if abs(delta)>abs(turns[-1][1]): turns[-1][0] = at
                    turns[-1][1] += delta
                else:
                    turns.append([at,delta])
        prev = angle
        at += length
    cues = []
    for d,a in turns:
        if abs(a)<21: continue
        direction = '右' if a>0 else '左'
        label = direction+('急弯' if abs(a)>99 else '转' if abs(a)>49 else '弯')
        cues.append([round(d,1),'right' if a>0 else 'left',label])
    assert spec['loop']==(pts[0]==pts[-1])
    print(spec['name'],round(at,2),len(cues))
    return dict(**spec,width=7.2,xyz=[[x,.181 if z>690 and -340<x<-240 else .115,z] for x,z in pts],cues=cues)


if __name__=='__main__':
    data = [compile_course(t) for t in json.loads((ROOT/'tracks.json').read_text('utf8'))]
    (ROOT/'assets/courses.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),'utf8')
