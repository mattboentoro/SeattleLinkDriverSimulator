"""Render one offline voice track. See README.txt for the optional Kokoro inputs."""
import json
from pathlib import Path
import sys

import numpy as np
import onnxruntime as ort
from scipy.signal import butter, sosfilt
import soundfile as sf

SRC = Path(__file__).resolve().parents[1] / 'src'
RATE = 24000

# Kokoro's US English phonemes keep local names, abbreviations and street
# numbers independent of the pronunciation dictionaries on players' devices.
STATIONS = {
    'Lynnwood City Center': 'lˈɪnwʊd sˈɪɾi sˈɛntəɹ',
    'Mountlake Terrace': 'mˈWntlˌAk tˈɛɹəs',
    'Shoreline North/185th': 'ʃˈɔɹlˌIn nˈɔɹθ, wˌʌn ˌAɾi fˈɪfθ',
    'Shoreline South/148th': 'ʃˈɔɹlˌIn sˈWθ, wˌʌn fˌɔɹɾi ˈAtθ',
    'Pinehurst': 'pˈInhˌɜɹst',
    'Northgate': 'nˈɔɹθɡˌAt',
    'Roosevelt': 'ɹˈOzəvˌɛlt',
    'U District': 'jˈu dˈɪstɹɪkt',
    'University of Washington': 'jˌunəvˈɜɹsəɾi əv wˈɑʃɪŋtən',
    'Capitol Hill': 'kˈæpəɾᵊl hˈɪl',
    'Westlake': 'wˈɛstlˌAk',
    'Symphony': 'sˈɪmfəni',
    'Pioneer Square': 'pˌIənˈɪɹ skwˈɛɹ',
    'International District/Chinatown': 'ˌɪntəɹnˈæʃənᵊl dˈɪstɹɪkt, ʧˈInətˌWn',
    'Stadium': 'stˈAdiəm',
    'SODO': 'sˈOdˌO',
    'Beacon Hill': 'bˈikən hˈɪl',
    'Mount Baker': 'mˈWnt bˈAkəɹ',
    'Columbia City': 'kəlˈʌmbiə sˈɪɾi',
    'Othello': 'OθˈɛlO',
    'Rainier Beach': 'ɹAnˈɪɹ bˈiʧ',
    'Tukwila International Boulevard': 'tʌkwˈɪlə ˌɪntəɹnˈæʃənᵊl bˈʊləvˌɑɹd',
    'SeaTac/Airport': 'sˈitˌæk ˈɛɹpˌɔɹt',
    'Angle Lake': 'ˈæŋɡᵊl lˈAk',
    'Kent Des Moines': 'kˈɛnt də mˈYnz',
    'Star Lake': 'stˈɑɹ lˈAk',
    'Federal Way Downtown': 'fˈɛdɹəl wˈA dˈWntˌWn',
    'Judkins Park': 'ʤˈʌdkɪnz pˈɑɹk',
    'Mercer Island': 'mˈɜɹsəɹ ˈIlənd',
    'South Bellevue': 'sˈWθ bˈɛlvjˌu',
    'East Main': 'ˈist mˈAn',
    'Bellevue Downtown': 'bˈɛlvjˌu dˈWntˌWn',
    'Wilburton': 'wˈɪlbəɹtən',
    'Spring District': 'spɹˈɪŋ dˈɪstɹɪkt',
    'BelRed': 'bˈɛl ɹˈɛd',
    'Overlake Village': 'ˈOvəɹlˌAk vˈɪlɪʤ',
    'Redmond Technology': 'ɹˈɛdmənd tɛknˈɑləʤi',
    'Marymoor Village': 'mˈɛɹimˌɔɹ vˈɪlɪʤ',
    'Downtown Redmond': 'dˈWntˌWn ɹˈɛdmənd',
}


def speaker(audio):
    # Restrict the bandwidth, lift consonants and add two short reflections
    # from the car interior. Bake this once rather than filtering every frame.
    def band(low, high):
        return butter(2, [low, high], fs=RATE, btype='bandpass', output='sos')

    x = sosfilt(band(155, 5900), audio)
    x += .3 * sosfilt(band(1250, 3400), x)
    active = np.flatnonzero(np.abs(x) > .004)
    x = x[max(0, active[0] - 240):active[-1] + 480]
    x = .8 * np.tanh(.24 * x / np.sqrt(np.mean(x ** 2)))
    # Guard each splice with silence and align the cue sheet to milliseconds.
    x = np.pad(x, (1440, 3600 + (-len(x)) % 24))
    for delay, gain in [(408, .115), (912, .06)]:
        x[delay:] += gain * x[:-delay]
    return x


def pack(folder):
    vocab = json.loads((folder / 'tokenizer.json').read_text(encoding='utf-8'))['model']['vocab']
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    model = ort.InferenceSession(str(folder / 'model.onnx'), options, providers=['CPUExecutionProvider'])
    kore, heart = (np.fromfile(folder / f'af_{name}.bin', np.float32).reshape(-1, 1, 256)
                   for name in ('kore', 'heart'))
    voice = .8 * kore + .2 * heart
    phrases = {
        'Next stop': 'nˈɛkst stˈɑp:',
        'Now entering': 'nˈW ˈɛntəɹɪŋ:',
        'Doors to my left': 'dˈɔɹz tə mI lˈɛft.',
        'Doors to my right': 'dˈɔɹz tə mI ɹˈIt.',
    }
    for line, number, south in [(1, 'wˈʌn', 'Federal Way Downtown'), (2, 'tˈu', 'Downtown Redmond')]:
        for end in (south, 'Lynnwood City Center'):
            phrases[f'{line} Line to {end}'] = f'{number} lˈIn tə {STATIONS[end]}.'
    phrases.update({name: phones + '.' for name, phones in STATIONS.items()})

    clips, cues = [], {}
    offset = 0
    for name, phones in phrases.items():
        tokens = [vocab[p] for p in phones]
        audio, = model.run(None, {'input_ids': np.array([[0, *tokens, 0]], dtype=np.int64),
                                  'style': voice[len(tokens)], 'speed': np.array([.96], np.float32)})
        clip = speaker(audio[0])
        clips.append(clip)
        cues[name] = [offset / RATE, len(clip) / RATE]
        offset += len(clip)
    sf.write(SRC / 'announcements.mp3', np.concatenate(clips), RATE,
             bitrate_mode='VARIABLE', compression_level=.45)
    (SRC / 'announcement-cues.json').write_text(json.dumps(cues, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    pack(Path(sys.argv[1]))
