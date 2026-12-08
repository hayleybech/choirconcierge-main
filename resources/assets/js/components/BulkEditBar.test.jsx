import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import BulkEditBar from './BulkEditBar';

describe('BulkEditBar', () => {
	it('renders custom actions when selections are active', () => {
		render(
			<BulkEditBar
				bulkEdit={{
					isAllowed: true,
					selectedIds: [1],
					noun: 'singer',
					clearSelections: vi.fn(),
					setIsForcedMobile: vi.fn(),
					canUpdate: false,
					canDelete: false,
				}}
				actions={<button>Going</button>}
			/>
		);

		expect(screen.getByText('Going')).toBeTruthy();
	});
});