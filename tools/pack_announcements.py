"""Render the onboard voice and door sounds. See README.txt for the optional Kokoro inputs."""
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


def door_sound(closing):
    # Car 223: the lock releases before opening; the closing bell leads the slide.
    lead, travel = (.7 if closing else .2), 2.4
    end = lead + travel
    t = np.arange(round((end + .16) * RATE)) / RATE
    rng = np.random.default_rng(52 if closing else 51)

    def noise(low, high):
        band = butter(2, [low, high], fs=RATE, btype='bandpass', output='sos')
        x = sosfilt(band, rng.standard_normal(len(t)))
        return x / x.std()

    def strike(at, decay, attack=.002):
        age = np.maximum(t - at, 0)
        return (1 - np.exp(-age / attack)) * np.exp(-age / decay)

    # The roller sound and motor pitch follow the speed of the sliding leaves.
    progress = np.clip((t - lead) / travel, 0, 1)
    speed = 4 * progress * (1 - progress)
    phase = 2 * np.pi * np.cumsum(106 + (132 if closing else 162) * speed) / RATE
    rumble, rollers, hiss = noise(65, 340), noise(430, 1650), noise(2100, 6700)
    motor = .007 * np.sin(phase) + .004 * np.sin(phase * 3.01)
    x = speed * (motor + .037 * rumble + .012 * rollers + .005 * hiss)
    x += (.11 * rollers + .039 * hiss) * strike(lead, .045)
    if closing:
        # Two sustained bells about a second apart. The first rings most
        # strongly at the octave; the lower bell has a clearer fundamental.
        for at, hz, fundamental, octave in [(.015, 656, .102, .166), (.995, 522, .19, .092)]:
            phase = 2 * np.pi * hz * (t - at)
            x += fundamental * np.sin(phase) * strike(at, .57, .023)
            x += octave * np.sin(2 * phase) * strike(at, .45, .034)
            x += .029 * np.sin(4 * phase) * strike(at, .24, .016)
        x += (.23 * rumble + .08 * rollers) * strike(end - .036, .044)
        x += (.12 * rumble + .17 * rollers + .09 * hiss) * strike(end + .012, .023)
    else:
        # A dull bolt release and a second, lighter catch. No opening beep.
        x += (.26 * rumble + .105 * rollers + .078 * hiss) * strike(.015, .042)
        x += (.14 * noise(335, 605) + .065 * hiss) * strike(.158, .04)
        x += .048 * hiss * strike(lead, .12)
        x += (.17 * rumble + .039 * rollers) * strike(end - .105, .035)
    for delay, gain in [(408, .15), (912, .08)]:
        x[delay:] += gain * x[:-delay]
    return .85 * np.tanh(x) * np.clip((end + .15 - t) / .06, 0, 1)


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
    boarding = {}
    for line, number, south in [(1, 'wˈʌn', 'Federal Way Downtown'), (2, 'tˈu', 'Downtown Redmond')]:
        for end in (south, 'Lynnwood City Center'):
            service = f'{line} Line to {end}'
            phrases[service] = f'{number} lˈIn tə {STATIONS[end]}.'
            boarding[f'This is the {service}'] = f'ðɪs ɪz ðə {phrases[service]}'
    phrases.update({name: phones + '.' for name, phones in STATIONS.items()})
    phrases.update(boarding)

    clips = {}
    for name, phones in phrases.items():
        tokens = [vocab[p] for p in phones]
        audio, = model.run(None, {'input_ids': np.array([[0, *tokens, 0]], dtype=np.int64),
                                  'style': voice[len(tokens)], 'speed': np.array([.96], np.float32)})
        clips[name] = speaker(audio[0])
    clips['Doors opening'] = door_sound(False)
    clips['Doors closing'] = door_sound(True)

    offset, cues = 0, {}
    for name, clip in clips.items():
        cues[name] = [offset / RATE, len(clip) / RATE]
        offset += len(clip)
    sf.write(SRC / 'announcements.mp3', np.concatenate(list(clips.values())), RATE,
             bitrate_mode='VARIABLE', compression_level=.45)
    (SRC / 'announcement-cues.json').write_text(json.dumps(cues, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    pack(Path(sys.argv[1]))
