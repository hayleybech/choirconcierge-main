import React from 'react';
import { render } from '@testing-library/react';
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
});