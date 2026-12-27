import { describe, expect, it } from 'vitest';
import { placeSingerAtRiserSpot, resolveRiserStackDropAction } from './riserStackDragDrop';

describe('riser stack drag-and-drop', () => {
	const singer = {id: 4, user: {name: 'Riley Singer'}};

	it('places a singer dragged from the holding area into a spot', () => {
		const position = {row: 2, column: 1};

		expect(resolveRiserStackDropAction(
			{type: 'singer', source: 'holding', singer},
			{type: 'spot', position}
		)).toEqual({type: 'place-on-spot', source: 'holding', singer, position});

		const positions = placeSingerAtRiserSpot([{id: 5}, singer], singer, position);

		expect(positions).toEqual([{id: 5}, {...singer, position}]);
		expect(singer.position).toBeUndefined();
	});

	it('returns a singer dragged from a spot to the holding area', () => {
		expect(resolveRiserStackDropAction(
			{type: 'singer', source: 'spot', singer},
			{type: 'holding-area'}
		)).toEqual({type: 'return-to-holding-area', singer});
	});

	it('ignores drops without an applicable target', () => {
		expect(resolveRiserStackDropAction({type: 'singer', source: 'holding', singer}, null)).toBeNull();
		expect(resolveRiserStackDropAction({type: 'singer', source: 'holding', singer}, {type: 'holding-area'})).toBeNull();
		expect(resolveRiserStackDropAction({type: 'singer', source: 'other', singer}, {type: 'spot', position: {row: 0, column: 0}})).toBeNull();
		expect(resolveRiserStackDropAction({type: 'other', source: 'spot', singer}, {type: 'spot', position: {row: 0, column: 0}})).toBeNull();
	});
});