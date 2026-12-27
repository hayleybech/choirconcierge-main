import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import RiserStackHoldingArea from './RiserStackHoldingArea';

describe('RiserStackHoldingArea', () => {
	it('lists each singer once with voice-part tags, sorted by first name', () => {
		render(
			<DndContext>
				<RiserStackHoldingArea
					voiceParts={[
						{ id: 1, title: 'Soprano', colour: 'red' },
						{ id: 2, title: 'Alto', colour: 'blue' },
					]}
					singers={[
						{
							id: 1,
							user: {
								first_name: 'Taylor',
								last_name: 'Singer',
								name: 'Taylor Singer',
								avatar_url: '/taylor.png',
								height: Number.NaN,
							},
							enrolments: [],
						},
						{
							id: 2,
							user: {
								first_name: 'Alex',
								last_name: 'Singer',
								name: 'Alex Singer',
								avatar_url: '/alex.png',
								height: Number.NaN,
							},
							enrolments: [
								{ ensemble_id: 1, voice_part_id: 1 },
								{ ensemble_id: 2, voice_part_id: 2 },
								{ ensemble_id: 3, voice_part_id: 1 },
							],
						},
					]}
					setSelectedSinger={() => {}}
					selectedSinger={null}
					moveSelectedSingerToHoldingArea={() => {}}
					showImperial={false}
				/>
			</DndContext>
		);

		expect(screen.getAllByRole('listitem')).toHaveLength(2);
		expect(screen.getAllByText('Alex Singer')).toHaveLength(1);
		expect(screen.getAllByRole('button').map(button => button.textContent.trim())).toEqual(['Alex Singer', 'Taylor Singer']);
		expect(screen.queryByRole('heading', { name: 'Soprano' })).toBeNull();
		expect(screen.getAllByText('Soprano')).toHaveLength(1);
		expect(screen.getAllByText('Alto')).toHaveLength(1);
		expect(screen.getAllByRole('listitem')[1].textContent).not.toContain('Soprano');
	});

	it('allows a selected riser singer to be returned to the holding area', () => {
		const selectedSinger = {
			id: 3,
			user: { name: 'Jordan Singer', avatar_url: '/jordan.png', height: Number.NaN },
			enrolments: [],
		};
		const moveSelectedSingerToHoldingArea = vi.fn();

		render(
			<DndContext>
				<RiserStackHoldingArea
					voiceParts={[]}
					singers={[]}
					allSingers={[]}
					setSelectedSinger={() => {}}
					selectedSinger={selectedSinger}
					moveSelectedSingerToHoldingArea={moveSelectedSingerToHoldingArea}
					showImperial={false}
				/>
			</DndContext>
		);

		fireEvent.click(screen.getByRole('button', { name: 'Return Jordan Singer to holding area' }));

		expect(moveSelectedSingerToHoldingArea).toHaveBeenCalledOnce();
	});

	it('exposes holding singers as draggable when desktop dragging is enabled', () => {
		render(
			<DndContext>
				<RiserStackHoldingArea
					voiceParts={[]}
					singers={[{
						id: 4,
						user: { name: 'Riley Singer', avatar_url: '/riley.png', height: Number.NaN },
						enrolments: [],
					}]}
					setSelectedSinger={() => {}}
					selectedSinger={null}
					moveSelectedSingerToHoldingArea={() => {}}
					showImperial={false}
					dragEnabled
				/>
			</DndContext>
		);

		expect(screen.getByRole('button', {name: 'Riley Singer'}).getAttribute('aria-roledescription')).toBe('draggable');
	});
});