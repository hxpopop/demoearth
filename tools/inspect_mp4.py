# -*- coding: utf-8 -*-
"""
MP4 结构检查（无需 ffmpeg）
用法: python tools/inspect_mp4.py out/DemoEarth_20s_1080p30.mp4
输出: 容器结构 / 轨道编码 / 时长 / 采样数 / 音视频是否齐全
"""
import struct
import sys

CONTAINERS = {b'moov', b'trak', b'mdia', b'minf', b'stbl', b'edts', b'dinf', b'udta'}


def boxes(data, start, end, depth=0, out=None):
    if out is None:
        out = []
    pos = start
    while pos + 8 <= end:
        size = struct.unpack('>I', data[pos:pos + 4])[0]
        typ = data[pos + 4:pos + 8]
        header = 8
        if size == 1:
            size = struct.unpack('>Q', data[pos + 8:pos + 16])[0]
            header = 16
        elif size == 0:
            size = end - pos
        if size < header or pos + size > end:
            break
        out.append((typ, pos, size, header, depth))
        if typ in CONTAINERS:
            boxes(data, pos + header, pos + size, depth + 1, out)
        elif typ == b'stsd':
            # stsd 内部是样本条目（avc1/mp4a/...）
            boxes(data, pos + header + 8, pos + size, depth + 1, out)
        pos += size
    return out


def find(out, typ, depth=None):
    return [b for b in out if b[0] == typ and (depth is None or b[4] == depth)]


def main(path):
    with open(path, 'rb') as f:
        data = f.read()
    out = boxes(data, 0, len(data))

    ftyp = find(out, b'ftyp')
    brand = data[ftyp[0][1] + 8: ftyp[0][1] + 12].decode('ascii', 'replace') if ftyp else '?'

    mvhd = find(out, b'mvhd')
    dur = timescale = None
    if mvhd:
        p = mvhd[0][1] + mvhd[0][3]
        ver = data[p]
        if ver == 0:
            timescale, dur = struct.unpack('>II', data[p + 12:p + 20])
        else:
            timescale, dur = struct.unpack('>IQ', data[p + 20:p + 32])

    traks = []
    for t in find(out, b'trak'):
        tp, tsz = t[1], t[2]
        sub = boxes(data, tp + t[3], tp + tsz)
        hdlr = find(sub, b'hdlr')
        handler = data[hdlr[0][1] + 16: hdlr[0][1] + 20].decode('ascii', 'replace') if hdlr else '?'
        mdhd = find(sub, b'mdhd')
        sscale = sdur = 0
        if mdhd:
            p = mdhd[0][1] + mdhd[0][3]
            if data[p] == 0:
                sscale, sdur = struct.unpack('>II', data[p + 12:p + 20])
            else:
                sscale, sdur = struct.unpack('>IQ', data[p + 20:p + 32])
        stsz = find(sub, b'stsz')
        samples = struct.unpack('>I', data[stsz[0][1] + 16: stsz[0][1] + 20])[0] if stsz else 0
        stsd = find(sub, b'stsd')
        codec = '?'
        if stsd:
            p = stsd[0][1] + stsd[0][3] + 8
            codec = data[p + 4:p + 8].decode('ascii', 'replace')
        traks.append({
            'handler': handler, 'codec': codec, 'samples': samples,
            'timescale': sscale, 'duration': sdur / sscale if sscale else 0,
        })

    mdat = find(out, b'mdat')
    print('文件: %s' % path)
    print('大小: %.2f MB' % (len(data) / 1048576))
    print('ftyp: %s' % brand)
    print('容器时长: %.3f s (timescale=%s)' % (dur / timescale if timescale else 0, timescale))
    print('mdat: %d 个, 合计 %.2f MB' % (len(mdat), sum(m[2] for m in mdat) / 1048576))
    for i, t in enumerate(traks):
        print('轨道 %d: handler=%s codec=%s samples=%d duration=%.3f s' %
              (i + 1, t['handler'], t['codec'], t['samples'], t['duration']))
    has_v = any(t['handler'] == 'vide' and t['codec'] == 'avc1' for t in traks)
    has_a = any(t['handler'] == 'soun' and t['codec'] == 'mp4a' for t in traks)
    print('视频轨(H.264): %s' % ('OK' if has_v else 'MISSING'))
    print('音频轨(AAC): %s' % ('OK' if has_a else '无（静音成片）'))
    return 0 if has_v else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'out/DemoEarth_20s_1080p30.mp4'))
