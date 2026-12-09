import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { usePage } from '@inertiajs/react';
import route from 'ziggy-js';
import { vi } from 'vitest';
import { Ziggy } from '../../../../js/ziggy';
import SingerAttendanceSummary from './SingerAttendanceSummary';

describe('SingerAttendanceSummary', () => {
	beforeEach(() => {
		usePage.mockReturnValue({
			props: {
				tenant: { id: 1, slug: 'test-choir' },
				user: { membership: null },
			},
		});
		vi.stubGlobal('route', (routeName, params) => route(routeName, params, true, Ziggy));
	});

	it('links to the displayed singer when the current user has no membership', () => {
		render(
			<SingerAttendanceSummary
				attendanceSummary={{ percentage: 75, attended: 6, total: 8 }}
				singer={{ id: 42 }}
			/>
		);

		expect(screen.getByRole('link', { name: 'View All' })).toHaveAttribute(
			'href',
			expect.stringContaining('/singers/42/attendance')
		);
	});

	it('uses the current user membership when no singer is supplied', () => {
		usePage.mockReturnValue({
			props: {
				tenant: { id: 1, slug: 'test-choir' },
				user: { membership: { id: 17 } },
			},
		});

		render(<SingerAttendanceSummary attendanceSummary={{ percentage: 75, attended: 6, total: 8 }} />);

		expect(screen.getByRole('link', { name: 'View All' })).toHaveAttribute(
			'href',
			expect.stringContaining('/singers/17/attendance')
		);
	});
});
