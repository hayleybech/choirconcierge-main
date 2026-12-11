import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import TableMobile, { TableMobileHeader, TableMobileSelectableLink } from './TableMobile';

describe('TableMobile', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('renders a semantic list that grows with the page instead of creating a nested scroll area', () => {
		const { container } = render(
			<TableMobile>
				<li>Table row</li>
			</TableMobile>
		);

		expect(screen.getByText('Table row')).toBeTruthy();
		expect(screen.getByRole('list')).toBeTruthy();
		expect(screen.getByRole('listitem')).toBeTruthy();
		expect(container.firstChild.className).toBe('');
		expect(container.querySelector('ul').parentElement.className).toBe('');
	});

	it('keeps the mobile table header sticky at the top', () => {
		const { container } = render(
			<TableMobileHeader bulkEdit={{ isActiveMobile: false, noun: 'Singer' }}>Actions</TableMobileHeader>
		);

		expect(container.firstChild.className).toContain('sticky top-[47px]');
	});

	it('applies responsive visibility directly to the sticky header', () => {
		const { container } = render(
			<TableMobileHeader bulkEdit={{ isActiveMobile: false, noun: 'Singer' }} className="lg:hidden">
				Actions
			</TableMobileHeader>
		);

		expect(container.firstChild.className).toContain('lg:hidden');
	});

	it('renders mobile header actions', () => {
		render(<TableMobileHeader bulkEdit={{ isActiveMobile: false, noun: 'Singer' }}>Actions</TableMobileHeader>);

		expect(screen.getByText('Actions')).toBeTruthy();
	});

	it('selects a row on long touch and prevents the link click', () => {
		const toggleSelection = vi.fn();
		const bulkEdit = { isAllowed: true, isActiveMobile: false, selectedIds: [], toggleSelection };
		render(
			<TableMobileSelectableLink url="/events/17" bulkEdit={bulkEdit} value={17} showChevron={false}>
				Event
			</TableMobileSelectableLink>
		);

		const link = screen.getByRole('link', { name: 'Event' });
		const touchStartEvent = new Event('touchstart', { bubbles: true, cancelable: true });
		link.dispatchEvent(touchStartEvent);

		act(() => {
			vi.advanceTimersByTime(600);
		});

		link.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));
		const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
		link.dispatchEvent(clickEvent);

		expect(toggleSelection).toHaveBeenCalledWith(17);
		expect(clickEvent.defaultPrevented).toBe(true);
	});

	it('keeps link navigation available on a normal touch', () => {
		const toggleSelection = vi.fn();
		const bulkEdit = { isAllowed: true, isActiveMobile: false, selectedIds: [], toggleSelection };
		render(
			<TableMobileSelectableLink url="/events/17" bulkEdit={bulkEdit} value={17} showChevron={false}>
				Event
			</TableMobileSelectableLink>
		);

		const link = screen.getByRole('link', { name: 'Event' });
		link.dispatchEvent(new Event('touchstart', { bubbles: true, cancelable: true }));
		link.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));
		const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
		link.dispatchEvent(clickEvent);

		expect(link.getAttribute('href')).toBe('/events/17');
		expect(clickEvent.defaultPrevented).toBe(false);
		expect(toggleSelection).not.toHaveBeenCalled();
	});
});
