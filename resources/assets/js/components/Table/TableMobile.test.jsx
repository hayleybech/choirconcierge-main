import React from 'react';
import { render, screen } from '@testing-library/react';
import TableMobile, { TableMobileHeader } from './TableMobile';

describe('TableMobile', () => {
	it('renders mobile list items with list semantics', () => {
		render(
			<TableMobile>
				<li>Table row</li>
			</TableMobile>
		);

		expect(screen.getByText('Table row')).toBeTruthy();
		expect(screen.getByRole('list')).toBeTruthy();
		expect(screen.getByRole('listitem')).toBeTruthy();
	});

	it('renders mobile header actions', () => {
		render(
			<TableMobileHeader bulkEdit={{ isActiveMobile: false, noun: 'Singer' }}>Actions</TableMobileHeader>
		);

		expect(screen.getByText('Actions')).toBeTruthy();
	});
});