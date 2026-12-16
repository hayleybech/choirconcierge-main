import { describe, expect, it } from 'vitest';
import { createSongFilterDescriptors } from './SongFilterDescriptors';

describe('song filters', () => {
	it('does not expose the deprecated audition songs filter', () => {
		const filters = createSongFilterDescriptors({
			statuses: [],
			defaultStatuses: [],
			categories: [],
			userEnsemblesCount: 0,
			ensembles: [],
		});

		expect(filters.map(filter => filter.name)).not.toContain('show_for_prospects');
	});
});
