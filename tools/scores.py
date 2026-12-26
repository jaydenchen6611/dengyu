"""Instrumental excerpts. See music/SOURCES.txt for the exact historic editions.

Parts follow the printed key signatures. Capitals start at C4, lower case at C5.
A comma drops an octave. An optional number counts sixteenth notes, t is one
triplet eighth, a dash is a rest. Each bar has a separate harmonic cue.
"""
import re
from dataclasses import dataclass

@dataclass(frozen=True)
class Score:
    name: str
    bpm: int
    beats: int
    accidentals: str
    bars: list
    repeats: int = 1

def phrase(notes, chords):
    bars = notes.split('|')
    assert len(bars) == len(chords.split()), (bars, chords)
    return list(zip(bars, chords.split()))

def read_bar(notes, key, beats):
    elapsed = 0
    events = []
    for part in notes.split():
        name, accidental, octave, length = re.fullmatch(r"([a-gA-G-])([=#]?)([,']?)(\d*|t)", part).groups()
        duration = 1/3 if length == 't' else int(length or 4)/4
        if name != '-':
            step = name.upper()
            pitch = 60 + 'C D EF G A B'.index(step) + 12 * (name.islower() + (octave == "'") - (octave == ','))
            pitch += int(accidental=='#') if accidental else int(step+'#' in key) - int(step+'b' in key)
            events.append((elapsed, pitch, duration))
        elapsed += duration
    assert abs(elapsed-beats) < .0001, (notes, elapsed, beats)
    return events

# 1928. No. 1, first variation with a return to its opening figure.
buds = phrase("""
e2 e1 e1 a2 a1 a1 g2 g1 g1 g2 a2 | g2 g1 g1 g2 a2 e2 e1 e1 a2 a1 a1 |
g2 a2 e2 d2 B d | B2 d2 A2 B2 d g | e2 g2 d2 B2 A8 |
d2 e2 d2 B2 A d | d2 B2 d2 g2 e g | E - G E |
G A B d | B8 G E | G A B2 e2 d | A2 d2 B B d |
B2 d2 B2 A2 G G | E2 E2 G2 E2 G G2 B2 | A2 G2 A A2 d2 B2 A2 |
d G d2 G2 -2 A2 | B d B2 d2 A2 B2 | d6 d2 d -2 g2 |
d2 g2 e2 d2 B e | e2 d2 B2 A2 G8 | G2 A2 d2 B2 A8 |
g2 a2 g2 e2 d2 B2 d2 e2 | g2 a2 g e8 | e2 e2 a2 g2 e8
""", "Em Em Em G C G Em Em Em Em Em Em G Em Am G G G C G D Em Em Em")

# John Barrow, 1804, plate opposite the text on p.316.
jasmine = phrase("""
B B2 d2 e2 g2 g2 e2 | d d2 e2 d - | B B2 d2 e2 g2 g2 e2 | d d2 e2 d - |
d d d B2 d2 | e e d8 | B A2 B2 d B2 A2 | G G2 A2 G8 |
B2 A2 G2 B2 A6 B2 | d e2 g2 d8 | A B2 d2 A2 B2 G2 E2 | D8 E G |
A6 B2 G2 A2 G2 E2 | D8 -8
""", "G G Em G G C G G Em G Am D Em D")

# Haverford College Song Book, pp. 76-77. Transposed to C for the music box.
bells = phrase("""
E2 E2 E | E2 E2 E | E2 G2 C2 D2 | E8 |
F2 F2 F2 F2 | F2 E2 E2 E1 E1 | E2 D2 D2 E2 | D G |
E2 E2 E | E2 E2 E | E2 G2 C2 D2 | E8 |
F2 F2 F2 F2 | F2 E2 E2 E1 E1 | G2 G2 F2 D2 | C8
""", "C C C C F F:C G G C C C C F F:C G C")
verse = phrase("""
G,2 E2 D2 C2 | G, -2 G,1 G,1 | G,2 E2 D2 C2 | A,6 A,2 |
A,2 F2 E2 D2 | B,6 B,2 | B,2 G2 F2 E2 | C6 G,2 |
G,2 E2 D2 C2 | G,6 G,2 | G,2 E2 D2 C2 | A,6 A,2 |
A,2 F2 E2 D2 | G2 G2 G2 G2 | A2 G2 F2 D2 | C8
""", "C C C F F G G C C C C F F C G C")

# Gruber VII, upper part, closing 'Tutti' recapitulation.
carol = phrase("""
A3 B1 A2 F -2 | A3 B1 A2 F -2 | e3 d#1 e2 c -2 | d3 c1 d2 A -2 |
B B2 d3 c1 B2 | A3 B1 A2 F -2 | B B2 d3 c1 B2 | A3 B1 A2 F -2 |
c3 c1 c2 e3 d1 c2 | d6 f -2 | d3 A1 F2 A3 G1 E2 | D12
""", "D D A D G D G D A D D:A D")

# Gu Ziren, 1928. No. 8. First and second endings written out.
bamboo = phrase("""
-8 | D2 F2 B2 F2 | A d | B2 A2 F | F2 A2 F2 E2 | D8 |
B2 d2 F2 A2 | B F | A8 | d2 B2 F2 B2 | A8 |
B2 A2 F2 B2 | A8 | A d | B F | A2 E2 F2 E2 | D8
""", "D D D Bm D D Bm G A D A D D D Bm A D")
lullaby = phrase("D D2 F2 | E - | B2 d2 B2 d2 | e B", "Bm A G A")

# Gu Ziren, 1928. No. 6, including the responsorial drum syllables.
drum = phrase("""
B2 G2 F2 G2 B8 | G2 B2 c2 e2 B8 | B2 B e2 c B1 G3 | F2 B2 G2 F2 E8 |
E2 E C2 B B2 G2 | F3 F1 F3 G1 B8 | B2 B e2 c B1 G3 | F2 B2 G2 F2 E8 |
B Bt Gt Ft E2 F2 G2 B2 | F2 E2 C2 F2 E8 |
B F2 E2 E2 C2 E | B F2 E2 E2 C2 E | B E2 -2 B E2 -2 |
B E2 B2 E2 E2 C2 F2 | E2 E2 E2 C2 E8
""", "Eb Eb Ab Eb Ab Bb Ab Eb Eb Ab:Eb Eb Eb Eb Bb Eb")

# Northwestern University Song Book, 1917, p.107. Eighth-note pulse doubled.
friends = phrase("""
-12 D | G6 G2 G B | A6 G2 A B | G6 G2 B d | e12 e |
d6 B2 B G | A6 G2 A B | G6 E2 E D | G12 e |
d6 B2 B6 G2 | A6 G2 A B | d6 B2 B6 d2 | e12 e |
d6 B2 B G | A6 G2 A B | G6 E2 E D | G12 -
""", "G G D G C G D Em:D G G D G C G D Em:D G")

# Strauss, Henry Bollman edition, 1874, p.4. The voiced waltz responses
# are played separately from the sustained melody by the renderer.
danube = phrase("""
D F A | A12 | A12 | A - D | D F A | A12 | A12 | A - C |
C E B | B12 | B12 | B - C | C E B | B12 | B12 | A - D |
D F A | d12 | d12 | d - D | D F A | d12 | d12 | d - E |
E G B | b12 | b g# a | d'12 | d' b f | f8 e | b8 a | d8 -
""", "D D D D D A A A A A A A A D D D D D D D D G G G Em Em A D D A A D")

scores = {
    9: Score('梅花三弄', 94, 4, 'F#', buds + buds[:7] + [buds[7]]),
    10: Score('茉莉花', 86, 4, 'F# C#', jasmine, 2),
    11: Score('铃儿响叮当', 101, 2, '', bells + verse + bells),
    12: Score('平安夜', 80, 3, 'F# C#', carol, 2),
    13: Score('紫竹调', 88, 2, 'F# C#', bamboo + lullaby + [('A8','D')] + lullaby +
              [('A6 B2','D'),('E2 F2 A3 B1','A'),('A8','D'),('A8','D')], 2),
    14: Score('凤阳花鼓', 103, 4, 'Bb Eb Ab', drum, 2),
    15: Score('友谊地久天长', 75, 4, 'F#', friends, 1),
    16: Score('蓝色多瑙河', 131, 3, 'F# C#', danube, 2)
}
