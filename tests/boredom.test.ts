import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

import {Boredom, ENTERTAIN_EVERY} from '../src/boredom.js';

describe('Boredom', () => {
    it('is due before she has ever entertained you', () => {
        assert.equal(new Boredom().isDue(0), true);
    });

    it('is not due right after she entertained you', () => {
        const boredom = new Boredom();
        boredom.entertained(1000);
        assert.equal(boredom.isDue(1000 + ENTERTAIN_EVERY - 1), false);
    });

    it('is due again once the wait is over', () => {
        const boredom = new Boredom();
        boredom.entertained(1000);
        assert.equal(boredom.isDue(1000 + ENTERTAIN_EVERY), true);
    });

    it('counts the wait from the last time, not the first', () => {
        const boredom = new Boredom();
        boredom.entertained(0);
        boredom.entertained(ENTERTAIN_EVERY);
        assert.equal(boredom.isDue(ENTERTAIN_EVERY + 1), false);
    });
});
