import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

import type Gio from 'gi://Gio';

import {VOICE_EVENTS, Voice, momentsOf, type MomentEvent, type VoiceEvent} from '../src/voice.js';

const PLAIN_LINE = 'Je bosse, là.';
const PASSAGE_LINE = 'Je passais.';
const MOMENT_LINE = 'Quelle époque.';
const MOMENT_EVENTS: readonly MomentEvent[] = ['matin', 'soir', 'vendredi', 'lundi', 'hiver', 'printemps', 'ete', 'automne'];
const LINES: Partial<Record<VoiceEvent, string[]>> = {
    tache_terminee: ['Fini : {texte}.'],
    pense_bete: ['Tu voulais {texte}.'],
    passage: [PASSAGE_LINE],
    ...Object.fromEntries(MOMENT_EVENTS.map(event => [event, [MOMENT_LINE]])),
};

/** Hands out `values` in turn, then keeps giving the last one. */
function sequence(...values: number[]): () => number {
    let index = 0;
    return () => values[Math.min(index++, values.length - 1)] ?? 0;
}

/** In clear, with `random` deciding every draw. */
function voiceDrawing(random: () => number): Voice {
    const voice = new Voice({talk: true, crepeSpeech: 0}, () => false, random);
    voice.loadLines(assetsWithLines());
    return voice;
}

/** Stands in for the assets directory: only what `loadLines()` calls on it. */
function assetsWithLines(): Gio.File {
    const raw = Object.fromEntries(VOICE_EVENTS.map(event => [event, LINES[event] ?? [PLAIN_LINE]]));
    const contents = new TextEncoder().encode(JSON.stringify(raw));
    const file = {load_contents: () => [true, contents, null]};
    return {get_child: () => file} as unknown as Gio.File;
}

/** Every draw at 0: every odds pass and the first line is picked. */
function voiceSpeaking(crepeSpeech: number): Voice {
    const voice = new Voice({talk: true, crepeSpeech}, () => false, () => 0);
    voice.loadLines(assetsWithLines());
    return voice;
}

describe('Voice in Crêpe', () => {
    it('says every line in clear at 0 %', () => {
        assert.deepEqual(voiceSpeaking(0).speak('notification'), {text: PLAIN_LINE, translation: null});
    });

    it('says a line in Crêpe at 100 %, with the line in clear as its translation', () => {
        assert.deepEqual(voiceSpeaking(100).speak('notification'), {text: 'Crêpe crêpe, crêpe.', translation: PLAIN_LINE});
    });

    it('keeps the filled values as they are in a line said in Crêpe', () => {
        const said = voiceSpeaking(100).speak('tache_terminee', {texte: 'build 14 vert'});
        assert.deepEqual(said, {text: 'Crêpe : build 14 vert.', translation: 'Fini : build 14 vert.'});
    });

    it('says a reminder in clear whatever the share', () => {
        const said = voiceSpeaking(100).pick('pense_bete', {texte: 'appeler Léa', heure: '15:00'});
        assert.deepEqual(said, {text: 'Tu voulais appeler Léa.', translation: null});
    });

    it('relays a script message as is at 100 %', () => {
        assert.equal(voiceSpeaking(100).relay('Le build est vert.'), 'Le build est vert.');
    });

    it('utters a remark written elsewhere as is at 100 %', () => {
        assert.equal(voiceSpeaking(100).utter('Tu bosses encore ?'), 'Tu bosses encore ?');
    });
});

describe('Voice looking in on you', () => {
    it('talks about her own life when the draw for the moment fails', () => {
        // The odds of a line, then the moment's draw, then the line.
        assert.equal(voiceDrawing(sequence(0, 0.9, 0)).speak('passage')?.text, PASSAGE_LINE);
    });

    it('talks about the moment when its draw passes', () => {
        assert.equal(voiceDrawing(() => 0).speak('passage')?.text, MOMENT_LINE);
    });

    it('only makes her gesture when the odds of a line fail', () => {
        assert.equal(voiceDrawing(() => 0.9).speak('passage'), null);
    });
});

describe('momentsOf', () => {
    it('has only the season to offer on a plain afternoon', () => {
        assert.deepEqual(momentsOf(new Date(2026, 10, 11, 15, 0)), ['automne']);
    });

    it('adds the morning before ten', () => {
        assert.deepEqual(momentsOf(new Date(2026, 6, 15, 9, 0)), ['matin', 'ete']);
    });

    it('adds Monday until early afternoon', () => {
        assert.deepEqual(momentsOf(new Date(2026, 3, 13, 11, 0)), ['lundi', 'printemps']);
    });

    it('lets a Monday afternoon be a day like another', () => {
        assert.deepEqual(momentsOf(new Date(2026, 3, 13, 15, 0)), ['printemps']);
    });

    it('prefers Friday to a plain evening', () => {
        assert.deepEqual(momentsOf(new Date(2026, 0, 16, 19, 0)), ['vendredi', 'hiver']);
    });

    it('counts December as winter', () => {
        assert.deepEqual(momentsOf(new Date(2026, 11, 2, 15, 0)), ['hiver']);
    });
});
