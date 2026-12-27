import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { vi } from 'vitest';
import RiserStackSpots from './RiserStackSpots';

describe('RiserStackSpots', () => {
	it('renders a singer assigned to a filled spot', () => {
		const { container } = render(
			<svg>
				<RiserStackSpots
					rows={1}
					spotsOnFrontRow={1}
					totalAngularWidth={85}
					risersStartRadius={100}
					rowHeightAlongRadius={10}
					origin={{ x: 0, y: 0 }}
					singers={[
						{
							id: 1,
							position: { row: 0, column: 0 },
							user: { id: 1, name: 'Alex Singer', height: 170 },
							user_avatar_thumb_url: '/alex.png',
							enrolments: [{ voice_part_id: 7 }],
						},
					]}
					voiceParts={[{ id: 7, title: 'Soprano', colour: 'red' }]}
					selectedSinger={null}
					setSelectedSinger={() => {}}
					moveSelectedSingerTo={() => {}}
				/>
			</svg>
		);

		expect(container.querySelector('text').textContent).toBe('AS');
	});

	it('deselects a singer when its selected spot is clicked', () => {
		const setSelectedSinger = vi.fn();
		const singer = {
			id: 1,
			position: { row: 0, column: 0 },
			user: { id: 1, name: 'Alex Singer', height: 170 },
			user_avatar_thumb_url: '/alex.png',
			enrolments: [],
		};
		const { container } = render(
			<DndContext>
				<svg>
					<RiserStackSpots
						editing
						rows={1}
						spotsOnFrontRow={1}
						totalAngularWidth={85}
						risersStartRadius={100}
						rowHeightAlongRadius={10}
						origin={{ x: 0, y: 0 }}
						singers={[singer]}
						selectedSinger={singer}
						setSelectedSinger={setSelectedSinger}
						moveSelectedSingerTo={() => {}}
					/>
				</svg>
			</DndContext>
		);

		fireEvent.click(container.querySelector('circle'));

		expect(setSelectedSinger).toHaveBeenCalledWith(null);
	});

	it('exposes an assigned singer as a draggable source in edit mode', () => {
		const { container } = render(
			<DndContext>
				<svg>
					<RiserStackSpots
						editing
						dragEnabled
						rows={1}
						spotsOnFrontRow={1}
						totalAngularWidth={85}
						risersStartRadius={100}
						rowHeightAlongRadius={10}
						origin={{ x: 0, y: 0 }}
						singers={[{
							id: 1,
							position: { row: 0, column: 0 },
							user: { id: 1, name: 'Alex Singer', height: 170 },
							user_avatar_thumb_url: '/alex.png',
							enrolments: [],
						}]}
						selectedSinger={null}
						setSelectedSinger={() => {}}
						moveSelectedSingerTo={() => {}}
					/>
				</svg>
			</DndContext>
		);

		expect(container.querySelector('[aria-roledescription="draggable"]')).not.toBeNull();
		expect(container.querySelector('[aria-label="Riser spot row 1, column 1: Alex Singer"]')).not.toBeNull();
	});
});