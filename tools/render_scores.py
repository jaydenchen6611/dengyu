"""Render the historical excerpts offline with Python 3, NumPy, SoX and FFmpeg.

All instruments are synthesized here, without record samples or soundfonts.
Usage from the project root: python3 -B tools/render_scores.py [track ids...]
"""
import json
from functools import lru_cache
from pathlib import Path
import re
import subprocess
import sys
import numpy as np
from scores import scores, read_bar

ROOT = Path(__file__).resolve().parents[1]
TAKES = ROOT / '素材' / '原声'
SR = 44100
TAU = 2 * np.pi
# Partial envelopes are calculated at control rate, then interpolated.
def interpolate(t, controls):
    return np.interp(t, np.arange(len(controls)) * .004, controls).astype('f')

# Amplitudes, resonance time, stretch and attack of the first few modes.
STRINGS = {
    'felt':  ([1,.69,.37,.21,.14,.12,.075,.048,.054,.03,.028,.016], 1.49, .00024, .004),
    'harp':  ([1,.37,.12,.04,.021,.045,.013,.015], .89, .00006, .004),
    'zheng': ([1,.64,.47,.25,.13,.19,.16,.053,.076,.077,.05,.04], .99, .00016, .0018),
    'lute':  ([1,.81,.49,.26,.08,.107,.152,.091,.074,.117,.065,.041], .49, .00012, .0015),
    'bass':  ([1,.68,.21,.093,.034,.022,.010], .54, .00007, .008),
    'box':   ([1,.055,.17,.054,.046,.02], .85, .00048, .003),
    'glass': ([1,.18,.08,.028,.009], 1.44, .00095, .006),
}
@lru_cache(maxsize=220)
def voice(kind, pitch, length, touch):
    """Render one damped note. Reuse only notes with the same articulation."""
    rng = np.random.default_rng(pitch * 509 + touch * 7 + len(kind))
    f = 440 * 2**((pitch-69)/12)
    hold = length/40
    sustain = kind in ('silk','flute','air')
    end = hold + (.36 if kind == 'flute' else 1.15 if sustain else 1.54)
    t = np.arange(round(SR*end), dtype='f')/SR
    tc = np.arange(int(end/.004)+2)*.004
    phase = TAU*f*t
    y = np.zeros_like(t)
    if sustain:
        # Delayed vibrato and tiny independent tuning fluctuations in each desk.
        wind = kind == 'flute'
        n = 1 if wind else 4
        amps = ([1,.27,.11,.053,.02,.009] if wind else
                [1,.18,.054] if kind=='air' else [1,.55,.29,.20,.12,.086,.047,.032,.024])
        attack = min(.056 if wind else .22, hold*.4)
        release = .068 if wind else .26
        env = (1-np.exp(-tc/attack))**1.8 * np.exp(-np.maximum(tc-hold,0)/release)
        for i in range(n):
            drift = np.sin(TAU*tc*rng.uniform(.45,.88)+i*1.7)
            vib = np.sin(TAU*tc*rng.uniform(4.6,5.5)+i+.24*drift)
            offset = 0 if wind else (i-1.5)*.00225
            pitch_variation = offset+.00091*drift+.0029*vib*np.minimum(1,tc/.35)
            if wind:
                pitch_variation -= .019*np.exp(-tc/.024)
            position = phase + interpolate(t, np.cumsum(pitch_variation)*TAU*f*.004)
            desk = np.zeros_like(t)
            for k,amp in enumerate(amps,1):
                desk += amp*np.sin(k*position + rng.uniform(-np.pi,np.pi))
            y += desk*interpolate(t,env*(.82+.10*drift+.046*vib))/np.sqrt(n)
        if wind:
            # Low level air, band-limited by differences of smoothed noise.
            noise = rng.normal(size=t.size+20).astype('f')
            blur = np.convolve(noise,np.ones(10,dtype='f')/10,mode='valid')
            y += (blur[11:]-blur[:-11])*interpolate(t,env*(.033+.15*np.exp(-tc/.085)))
    else:
        amps, decay, stretch, attack = STRINGS[kind]
        decay *= np.clip((330/f)**.32,.59,1.58)
        bright = kind in ('zheng','lute')
        # Pluck sharp at the onset, with a very slight bend on sustained zither notes.
        bend = (.00055 if bright else .00015)*(1-np.exp(-tc/.019))
        if kind == 'zheng' and hold>.6:
            bend += .00042*np.sin(TAU*tc*4.18)*np.clip((tc-.18)*3,0,1)
        position = phase+interpolate(t,TAU*f*bend)
        for k,amp in enumerate(amps,1):
            ratio = k*(1+stretch*(k*k-1))**.5
            if kind=='box':
                ratio = (1,2,3.01,5.37,8.37,11.05)[k-1]
            if ratio*f>14500:
                break
            env = np.exp(-tc*(1+.23*(k-1)**1.31)/decay)
            if k>3:
                env *= 1+.24*np.exp(-tc/.03)
            if k<=3 and kind in ('felt','zheng','harp'):
                env *= .70+.30*np.cos(TAU*tc*f*(.0014+.00007*touch)*k)
            y += (amp*(1+.034*touch)*np.sin(ratio*position+rng.uniform(0,1.3))
                  *interpolate(t,env))
        # Hammer, nail, and soundboard transients.
        count = min(len(t), int(.10*SR))
        noise = rng.normal(size=count+7).astype('f')
        noise = np.convolve(noise,np.ones(8,dtype='f')/8,mode='valid')
        y[:count] += noise*(.28 if bright else .105)*np.exp(-t[:count]*95)
        release = .14 if kind in ('lute','bass') else .28
        env = (1-np.exp(-tc/attack))*np.exp(-np.maximum(tc-hold,0)/release)
        y *= interpolate(t,env)
    y *= np.clip((380/f)**.19,.55,1.24)
    y[-1024:] *= np.linspace(1,0,1024)
    return y

@lru_cache(maxsize=32)
def percussion(kind, index):
    rng = np.random.default_rng(index)
    t = np.arange(SR//2, dtype='f')/SR
    y = np.zeros_like(t)
    if kind == 'drum':
        y += np.sin(TAU*(119*t+.99*(1-np.exp(-t*47))))*np.exp(-t*12)
        y += .59*np.sin(TAU*223*t)*np.exp(-t*32)
        y += rng.normal(size=t.size)*.19*np.exp(-t*120)
    if kind == 'rim':
        y += np.sin(TAU*836*t)*np.exp(-t*55)+.65*np.sin(TAU*1280*t)*np.exp(-t*66)
    if kind == 'bells':
        for i in range(9):
            start = rng.uniform(0,.043)
            rel = np.maximum(0,t-start)
            y += np.sin(TAU*rel*rng.uniform(3800,8400))*np.exp(-rel*rng.uniform(13,30))*.19
    return y * np.minimum(t*820,1)

def chord(name):
    root = dict(C=36,Db=37,D=38,Eb=39,E=40,F=41,G=43,Ab=44,A=45,Bb=46,B=47)[name.rstrip('m')]
    third = 3 if name.endswith('m') else 4
    # Root, bass fifth, middle octave and upper voices.
    return [root,root+7,root+12,root+12+third,root+19,root+24,root+24+third,root+31]

class Take:
    def __init__(self, number, score):
        self.number = number
        self.rng = np.random.default_rng(number)
        self.speed = 60/score.bpm
        count = len(score.bars)*score.repeats
        self.start = [.12]
        for i in range(count):
            stretch = 1+.012*np.cos(i*1.2)+.025*(i%8==7)
            if i>=count-3:
                stretch += (.04,.14,.29)[i-count+3]
            self.start.append(self.start[-1]+self.speed*score.beats*stretch)
        self.samples = np.zeros((round((self.start[-1]+2.35)*SR),2),dtype='f')

    def mix(self, y, at, level, pan):
        frame = max(0,round((at+self.rng.normal(0,.007))*SR))
        pan = np.clip(pan,-.9,.9)
        level *= self.rng.uniform(.94,1.05)
        for channel in range(2):
            side = 1 if channel else -1
            pos = frame+round(max(-side*pan,0)*.00052*SR)
            dest = self.samples[pos:pos+len(y),channel]
            dest += y[:len(dest)] * (level * (.5+.5*pan*side)**.5)

    def note(self, instrument, pitch, beat, length, amp, pan):
        # Short quantization of note release only. The attack is not quantized.
        units = max(3,round(self.beat*length*40))
        y = voice(instrument,pitch,units,int(self.rng.integers(0,3)))
        self.mix(y,self.at+beat*self.beat,amp,pan)

    def hit(self, instrument, beat, amp, pan):
        self.mix(percussion(instrument,int(self.rng.integers(0,6))),self.at+beat*self.beat,amp,pan)

    def accompaniment(self, name, beat, span, bar, intensity, end):
        n = self.number
        c = chord(name)
        play = self.note
        def tone(inst, index, dt, dur, level, pan):
            play(inst,c[index],beat+dt,dur,level*intensity,pan)
        # Change register and density independently from the melody.
        if n in (9,10,13,14):
            pluck = {9:'harp',10:'zheng',13:'zheng',14:'lute'}[n]
            if n == 13 and bar == 0:
                for j,index in enumerate((2,4,5,4)):
                    tone('zheng', index, j/2, 1.6, .38, -.32)
                return
            tone('harp' if n!=14 else 'bass',0,0,span*.95,.43,-.13)
            pattern = ((1,2,4,5,4,3),(1,3,4,3,2,4),(1,2,3,4,5,4))[bar%3]
            for j,idx in enumerate(pattern):
                pos = (.5,1,1.5,2.5,3,3.5)[j]
                if pos >= span or (j in (2,4) and (bar%4==1 or intensity<.93)) or end:
                    continue
                tone(pluck,idx,pos,1.6,.235 if j<3 else .17,-.36+j*.11)
            if end or bar%4==3:
                for j in range(4):
                    tone(pluck,j+1,.065*j,span,.20,.32)
            if n==14 and not end and beat==0:
                self.hit('drum',0,.47,.05)
                self.hit('rim',1,.101,-.38)
                self.hit('drum',2,.32,.11)
                if bar%4!=3:
                    self.hit('rim',3,.077,.45)
            if n==14:
                return
        elif n in (11,16):
            tone('bass',0,0,.93,.48,-.08)
            for dt in (1,2) if n==16 else (.5,1.5):
                if end:
                    break
                for j in (2,3,4):
                    tone('harp' if n==16 else 'felt',j,dt+.018*(j-3),.74,
                         (.17 if n==16 else .14)*(.8 if dt>1 else 1),.26)
            if n==11 and not end:
                self.hit('bells',0,.085,.37)
                self.hit('bells',1,.062,-.42)
                if bar%4==2:
                    self.hit('bells',1.5,.029,.18)
                if bar%2==0:
                    tone('bass',1,1,.71,.27,-.15)
                if bar<32:
                    return
        else:
            tone('felt',0,0,span,.48,-.19)
            pattern = ((1,2,3,4,2,4,3),(1,3,4,5,4,3,2))[bar%2]
            for j,idx in enumerate(pattern):
                dt = (j+1)/2
                if dt>=span or end or (bar%3==0 and j==4):
                    continue
                tone('felt' if n==12 or j<3 else 'harp',idx,dt,1.8,.22 if j<3 else .16,-.28+j*.066)
        for j,idx in enumerate((1,2,3)):
            tone('silk' if n in (12,15,16) or intensity>1.01 else 'air',idx,
                 .04*j,span*.99,(.125,.16,.095)[j],(-.46,.34,.53)[j])
        if end:
            for j in range(5):
                tone('harp',j+1,.11*j,span,.20,.31)
        elif n in (12,15) and bar%4==1:
            tone('glass',6,span-.43,2,.064,.58)

    def melody(self, events, bar, section, intensity):
        n = self.number
        for beat,pitch,length in events:
            weight = (1 if beat==0 else .91 if beat%1==0 else .79)
            amp = .76*intensity*weight*min(1,.77+length*.32)
            if n in (9,10,13):
                # Alternating wind solo and plucked responses, sustained notes
                # carry the breath line while the zither is still ringing.
                wind = (n==9 and 8<=bar<24) or (n==10 and not section) or (n==13 and not section)
                lead = 'lute' if n==13 else 'zheng'
                self.note(lead,pitch,beat,length+.42,amp*(.29 if wind else .87),-.21)
                if wind or length>=1.5 or section or (n==9 and bar>=24):
                    self.note('flute',pitch,beat+.016,length*.91,amp*(1.18 if wind else .58),.12)
                if length>=1 and beat==0 and bar%3==1:
                    self.note('harp',pitch+12,beat+.028,length,.12,.42)
            elif n==14:
                self.note('lute',pitch,beat,length+.22,amp,.16)
                self.note('zheng',pitch+12,beat+.023,length+.4,amp*(.23 if section else .12),-.27)
                if section or (bar<8 and length>=1.5):
                    self.note('flute',pitch+12,beat,length*.91,amp*(.85 if section else .35),-.06)
            elif n==11:
                self.note('box',pitch+12,beat,length+.35,amp*(.56 if 16<=bar<32 else .81),.14)
                self.note('felt',pitch,beat,length+.18,amp*(.84 if 16<=bar<32 else .57),-.17)
                if bar>=32 and beat==0:
                    self.note('glass',pitch+12,beat+.04,1.7,amp*.19,-.42)
            elif n in (12,15):
                self.note('felt',pitch,beat,length+.43,amp,-.11)
                lift = (n==15 and bar>=9) or (n==12 and section)
                self.note('glass' if n==15 else 'box',pitch+12,beat+.026,length+.67,
                          amp*(.36 if lift else .18),.21)
                if lift or length>=2:
                    self.note('silk',pitch,beat,length*.98,amp*(.66 if lift else .31),.05)
            else:
                # First waltz. Soft replies on the last beat and the downbeat.
                offset = -12 if bar>=25 else 0
                self.note('silk',pitch+offset,beat,length*.96,amp*(1.04 if section else .72),.05)
                self.note('felt',pitch+offset,beat,length+.22,amp*(.6 if section else .82),-.2)
                if section:
                    self.note('flute',pitch+offset,beat,length*.83,amp*.52,.19)
        if n==16 and 1<=bar<=22 and bar%4 in (1,2):
            high,low = ((81,78),(81,79),(83,79),(81,78),(86,81),(83,79))[bar//4]
            for dt,p in ([(2,high)] if bar%4==1 else [(0,high),(2,low)]):
                self.note('box',p,dt,.88,.34,.28)
                self.note('harp',p-12,dt,.86,.27,-.37)

    def arrange(self, score):
        bars = score.bars*score.repeats
        for i,(notes,chords) in enumerate(bars):
            self.at = self.start[i]
            self.beat = (self.start[i+1]-self.at)/score.beats
            section,bar = divmod(i,len(score.bars))
            rise = .11*np.sin(np.pi*(i%8+.2)/8)
            intensity = .91+rise+.06*section
            if i>=len(bars)-3:
                intensity *= (.95,.83,.74)[i-len(bars)+3]
            changes = chords.split(':')
            span = score.beats/len(changes)
            for j,ch in enumerate(changes):
                self.accompaniment(ch,j*span,span,bar,intensity,i==len(bars)-1)
            events = read_bar(notes,score.accidentals,score.beats)
            self.melody(events,bar,section,intensity)
        self.samples *= .65/np.max(abs(self.samples))
        voice.cache_clear()

def export(index):
    score = scores[index]
    take = Take(index,score)
    take.arrange(score)
    TAKES.mkdir(exist_ok=True,parents=True)
    audio = TAKES / f'{index}-{score.name}.wav'
    site = ROOT if (ROOT / 'index.html').exists() else ROOT / 'docs'
    dest = site / 'music' / f'{index:02}.mp3'
    room = 41 if index in (11,14) else 63 if index in (9,10,13) else 71
    # Leave headroom on both channels for the early reflections, then measure
    # the wet mix rather than matching the peaks of unrelated instruments.
    subprocess.run(['sox','-D','-t','f32','-c','2','-r',str(SR),'-','-b','24',str(audio),
                    'highpass','42','equalizer','290','1.45q','-1.35',
                    'reverb',str(room),'48','88','100','21','-1.8','lowpass','12100'],
                   input=take.samples.astype('<f4',copy=False).tobytes(),check=True)
    ff = ['ffmpeg','-hide_banner','-nostats','-i',str(audio)]
    measured = subprocess.run(ff+['-af','loudnorm=I=-19.5:TP=-2:LRA=12:print_format=json',
                                  '-f','null','-'],capture_output=True,check=True,text=True).stderr
    info = json.loads(measured[measured.rindex('{'):measured.rindex('}')+1])
    gain = min(-19.5-float(info['input_i']),-2.25-float(info['input_tp']))
    duration = len(take.samples)/SR
    filters = f'volume={gain:.3f}dB,afade=t=in:d=0.155,afade=t=out:st={duration-2.4:.4f}:d=2.4'
    subprocess.run(ff+['-y','-v','error','-map_metadata','-1','-af',filters,'-ar',str(SR),
                       '-c:a','libmp3lame','-b:a','128k',str(dest)],check=True)
    print(index,score.name,round(duration,1),'s',round(float(info['input_i'])+gain,1),'LUFS',flush=True)

if __name__ == '__main__':
    for track in (list(map(int,sys.argv[1:])) or scores):
        export(track)
