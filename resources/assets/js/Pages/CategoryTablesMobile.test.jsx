import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
import EventTypeTableMobile from './EventTypes/EventTypeTableMobile';
import SongCategoryTableMobile from './SongCategories/SongCategoryTableMobile';

vi.mock('@inertiajs/react', async () => {
	const React = await import('react');

	return {
		Link: React.forwardRef(({ href, children }, ref) => (
			<a href={href} ref={ref}>
				{children}
			</a>
		)),
		usePage: () => ({ props: { can: { create_event: true, create_song: true } } }),
	};
});

vi.mock('../hooks/useRoute', () => ({
	default: () => ({ route: name => `/${name}` }),
}));

test.each([
	{
		name: 'event type',
		Table: EventTypeTableMobile,
		category: { id: 1, title: 'Rehearsal', events_count: 1 },
	},
	{
		name: 'song category',
		Table: SongCategoryTableMobile,
		category: { id: 2, title: 'Carols', songs_count: 1 },
	},
])('runs $name actions from the row menu', async ({ Table, category }) => {
	const user = userEvent.setup();
	const showEditCategory = vi.fn();
	const showDeleteCategory = vi.fn();

	render(
		<Table categories={[category]} showEditCategory={showEditCategory} showDeleteCategory={showDeleteCategory} />
	);

	const row = screen.getByText(category.title).closest('li');
	await user.click(within(row).getByRole('button', { name: 'Open actions' }));
	await user.click(within(row).getByText('Edit'));
	expect(showEditCategory).toHaveBeenCalledWith(category);

	await user.click(within(row).getByRole('button', { name: 'Open actions' }));
	await user.click(within(row).getByText('Delete'));
	expect(showDeleteCategory).toHaveBeenCalledWith(category);
});
