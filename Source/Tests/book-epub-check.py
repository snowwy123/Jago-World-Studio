# SPDX-License-Identifier: MIT
# Opens the saved EPUBs as a strict reader would: archive order, XML, manifest, spine, links and pictures.
import sys,zipfile,posixpath,re
import xml.etree.ElementTree as ET
from pathlib import Path
X='{http://www.w3.org/1999/xhtml}';O='{http://www.idpf.org/2007/opf}'
for file in sorted(Path(sys.argv[1]).glob('*.epub')):
    z=zipfile.ZipFile(file);assert z.testzip() is None;first=z.infolist()[0]
    assert first.filename=='mimetype' and first.compress_type==0 and not first.extra and z.read('mimetype')==b'application/epub+zip'
    opf=ET.fromstring(z.read('OEBPS/content.opf'));items={i.get('id'):i for i in opf.iter(O+'item')};names={'OEBPS/'+i.get('href') for i in items.values()}
    assert len(items)==len(list(opf.iter(O+'item'))),'repeated id'
    real={n for n in z.namelist() if n.startswith('OEBPS/')}-{'OEBPS/content.opf'};assert real==names,(real^names)
    for i in items:assert re.match(r'^[A-Za-z_][\w.-]*$',i),i
    pages={};
    for i in items.values():
        if i.get('media-type')!='application/xhtml+xml':continue
        n='OEBPS/'+i.get('href');t=ET.fromstring(z.read(n));ids=[e.get('id') for e in t.iter() if e.get('id')];assert len(ids)==len(set(ids)),(n,'repeated ids');pages[n]=(t,set(ids))
        assert all(re.match(r'^[A-Za-z_][^\s]*$',x) for x in ids),(n,ids)
        assert (i.get('properties')=='svg')==any('svg}' in e.tag for e in t.iter()) or i.get('properties')=='nav',n
    links=pics=0
    for n,(t,_) in pages.items():
        for e in t.iter():
            assert e.tag.startswith(X) or 'svg}' in e.tag,e.tag
            for k in ('href','src'):
                v=e.get(k)
                if not v or re.match('https?:|mailto:',v):continue
                target,_,at=v.partition('#');full=posixpath.normpath('OEBPS/'+target) if target else n;assert full in names or full==n,(n,v)
                if at:assert at in pages[full][1],(n,v)
                links+=k=='href';pics+=k=='src'
        for im in t.iter(X+'img'):assert im.get('alt') is not None
        assert 'data:' not in ET.tostring(t,encoding='unicode'),n
    ncx=ET.fromstring(z.read('OEBPS/toc.ncx'));points=[p.get('playOrder') for p in ncx.iter() if p.tag.endswith('navPoint')];assert len(points)==len(set(points))
    spine=[r.get('idref') for r in opf.iter(O+'itemref')];assert all(s in items for s in spine)
    print(file.name,round(file.stat().st_size/1e6,1),'MB',len(spine),'pages',links,'links',pics,'pictures',len(points),'contents lines')
print('ok')
