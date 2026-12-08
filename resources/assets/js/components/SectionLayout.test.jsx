import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { useMediaQuery } from 'react-responsive';
import SectionLayout from './SectionLayout';

const setScrollDimensions = (element, { clientWidth, scrollWidth, scrollLeft = 0 }) => {
	Object.defineProperties(element, {
		clientWidth: { configurable: true, value: clientWidth },
		scrollWidth: { configurable: true, value: scrollWidth },
		scrollLeft: { configurable: true, writable: true, value: scrollLeft },
	});
};

vi.mock('react-responsive', () => ({
	useMediaQuery: vi.fn(),
}));

describe('SectionLayout', () => {
	const sections = [
		{ id: 'personal', column: 0, title: 'Personal Details', content: <div>Personal content</div> },
		{ id: 'membership', column: 0, title: 'Membership Details', content: <div>Membership content</div> },
		{ id: 'attendance', column: 1, title: 'Attendance', content: <div>Attendance content</div> },
		{
			id: 'desktop-only',
			column: 1,
			title: 'Desktop only',
			showOnMobile: false,
			content: <div>Desktop content</div>,
		},
		{ id: 'hidden', column: 1, title: 'Hidden', show: false, content: <div>Hidden content</div> },
	];
	const layout = {
		className:
			'grid-cols-1 divide-y divide-gray-300 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0 xl:grid-cols-4',
		columns: [{ className: 'sm:col-span-2' }, { className: 'sm:col-span-1' }],
	};

	it('renders only the desktop layout on desktop', () => {
		useMediaQuery.mockReturnValue(true);

		render(<SectionLayout sections={sections} layout={layout} />);

		expect(screen.queryAllByRole('tab')).toHaveLength(0);
		expect(screen.getAllByRole('heading')).toHaveLength(4);
		expect(screen.getByRole('heading', { name: 'Personal Details' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Desktop only' })).toBeTruthy();
		expect(screen.getByText('Desktop content')).toBeTruthy();
		expect(screen.queryByText('Hidden')).toBeNull();
	});

	it('renders only the mobile layout on mobile', () => {
		useMediaQuery.mockReturnValue(false);

		render(<SectionLayout sections={sections} layout={layout} />);

		const tabs = screen.getAllByRole('tab');
		expect(tabs).toHaveLength(3);
		expect(screen.getByRole('tabpanel').textContent).toContain('Personal content');
		fireEvent.click(tabs[1]);
		expect(screen.getByRole('tabpanel').textContent).toContain('Membership content');
		fireEvent.click(tabs[2]);
		expect(screen.getByRole('tabpanel').textContent).toContain('Attendance content');
		expect(screen.queryByText('Hidden')).toBeNull();
		expect(screen.queryByText('Desktop only')).toBeNull();
		expect(screen.queryByText('Desktop content')).toBeNull();
	});

	it('shows an accessible forward scroll control only while mobile tabs have remaining overflow', () => {
		useMediaQuery.mockReturnValue(false);

		render(<SectionLayout sections={sections} layout={layout} />);

		const tabList = screen.getByRole('tablist');
		setScrollDimensions(tabList, { clientWidth: 200, scrollWidth: 200 });
		fireEvent.resize(window);
		expect(screen.queryByRole('button', { name: 'Scroll tabs to the right' })).toBeNull();

		setScrollDimensions(tabList, { clientWidth: 200, scrollWidth: 600 });
		const scrollBy = vi.fn(({ left }) => {
			tabList.scrollLeft = Math.min(tabList.scrollLeft + left, tabList.scrollWidth - tabList.clientWidth);
			fireEvent.scroll(tabList);
		});
		tabList.scrollBy = scrollBy;
		fireEvent.resize(window);

		const scrollButton = screen.getByRole('button', { name: 'Scroll tabs to the right' });
		fireEvent.click(scrollButton);

		expect(scrollBy).toHaveBeenCalledWith({ left: 160, behavior: 'smooth' });
		expect(tabList.scrollLeft).toBe(160);
		expect(screen.getByRole('button', { name: 'Scroll tabs to the left' })).toBeTruthy();

		tabList.scrollLeft = 400;
		fireEvent.scroll(tabList);
		expect(screen.queryByRole('button', { name: 'Scroll tabs to the right' })).toBeNull();
		const scrollBackwardButton = screen.getByRole('button', { name: 'Scroll tabs to the left' });
		fireEvent.click(scrollBackwardButton);

		expect(scrollBy).toHaveBeenLastCalledWith({ left: -160, behavior: 'smooth' });
		expect(tabList.scrollLeft).toBe(240);

		tabList.scrollLeft = 0;
		fireEvent.scroll(tabList);
		expect(screen.queryByRole('button', { name: 'Scroll tabs to the left' })).toBeNull();
	});
});
