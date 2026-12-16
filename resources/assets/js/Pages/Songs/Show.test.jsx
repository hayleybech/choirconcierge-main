import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, vi } from 'vitest';
import { usePage } from '@inertiajs/react';
import { useMediaQuery } from 'react-responsive';
import Show from './Show';

vi.mock('@inertiajs/react', () => ({ usePage: vi.fn() }));
vi.mock('react-responsive', () => ({ useMediaQuery: vi.fn() }));
vi.mock('../../Layouts/TenantLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../components/ActionMenu/ActionMenuItem', () => ({
	default: ({ children }) => <button>{children}</button>,
}));
vi.mock('../../components/DeleteDialog', () => ({ default: () => null }));
vi.mock('../../components/DateTag', () => ({
	default: ({ date, label }) => (
		<span>
			{label ? `${label}: ` : ''}
			{date}
		</span>
	),
}));
vi.mock('../../components/EmptyState', () => ({ default: () => null }));
vi.mock('../../components/Icon', () => ({ default: () => null }));
vi.mock('../../components/PageHeader/PageHeader', () => ({
	PageHeader: ({ children }) => <header>{children}</header>,
	PageHeaderActions: ({ children }) => <div>{children}</div>,
	PageHeaderBreadcrumbs: () => null,
	PageHeaderContent: ({ children }) => <div>{children}</div>,
	PageHeaderMeta: ({ children }) => <div>{children}</div>,
	PageHeaderTitle: ({ children }) => <h1>{children}</h1>,
	PageHeaderTitleRow: ({ children }) => <div>{children}</div>,
}));
vi.mock('../../components/PageTopBar', () => ({
	__esModule: true,
	default: ({ children }) => <div>{children}</div>,
	PageActionsMenu: ({ children }) => <div>{children}</div>,
	PageTopNavigation: ({ children }) => <div>{children}</div>,
}));
vi.mock('../Forum/Topics/CompactTopicForm', () => ({
	default: ({ fixedAttachable, topicCategories }) => (
		<div
			data-testid="new-thread-form"
			data-attachable-type={fixedAttachable.type}
			data-attachable-id={fixedAttachable.id}
		>
			{topicCategories.map(category => category.title).join(', ')}
		</div>
	),
}));
vi.mock('../../components/Prose', () => ({ default: ({ content }) => <div>{content}</div> }));
vi.mock('../../components/SimplePanel', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('../../components/Song/Pdf', () => ({ default: () => null }));
vi.mock('../../components/SongAttachment/SongAttachmentList', () => ({
	default: () => <div>Attachment list content</div>,
}));
vi.mock('../../components/Song/LearningSummary', () => ({
	default: () => <div data-testid="learning-summary" />,
}));
vi.mock('../../components/Song/MyLearningStatus', () => ({
	default: ({ size }) => (
		<button data-testid="learning-status" data-size={size}>
			Learning status
		</button>
	),
}));
vi.mock('../../components/Song/SongCategoryTag', () => ({ default: ({ category }) => <span>{category.name}</span> }));
vi.mock('../../components/SongStatusTag', () => ({ default: () => <span>Published</span> }));
vi.mock('../../components/PitchButton', () => ({ default: ({ note, size }) => <span data-size={size}>{note}</span> }));
vi.mock('../../components/inputs/ButtonV2', () => ({ default: ({ children }) => <button>{children}</button> }));
vi.mock('../../components/inputs/ButtonLinkV2', () => ({ default: ({ children }) => <button>{children}</button> }));
vi.mock('../../contexts/player-context', async () => {
	const React = await vi.importActual('react');
	return { PlayerContext: React.createContext({ showFullscreen: false, setShowFullscreen: vi.fn() }) };
});
vi.mock('../../hooks/useInstrument', () => ({ useInstrument: () => [{}, vi.fn()] }));
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));

const createProps = () => ({
	song: {
		id: 1,
		title: 'Song title',
		pitch: 'C/D',
		status: { slug: 'published' },
		categories: [{ id: 1, name: 'Traditional' }],
		ensembles: [],
		created_at: '2030-01-01',
		updated_at: '2030-01-02',
		description: 'Song description',
		can: { update_song: true },
		my_learning: { status: 'not-started' },
		show_for_prospects: false,
	},
	attachment_types: { 'sheet-music': [] },
	status_count: {},
	voice_parts_count: {},
});

describe('Songs/Show', () => {
	beforeEach(() => {
		useMediaQuery.mockImplementation(({ query }) => query === '(min-width: 1024px)');
		usePage.mockReturnValue({ props: { can: {}, forumEnabled: true } });
	});

	it('shows song metadata and My Learning in Details, separate from Learning Summary', () => {
		render(<Show {...createProps()} />);

		const summaryPanel = screen.getByRole('tabpanel');
		const detailsHeading = within(summaryPanel).getByRole('heading', { name: 'Details' });
		const detailsSection = detailsHeading.parentElement.parentElement;

		for (const label of ['Pitch', 'Status', 'Category', 'Created', 'Updated', 'My Learning']) {
			expect(within(detailsSection).getByText(label)).toBeTruthy();
		}
		expect(screen.queryByText('Created: 2030-01-01')).toBeNull();
		expect(screen.queryByText('Updated: 2030-01-02')).toBeNull();
		expect(within(detailsSection).getByText('C')).toBeTruthy();
		expect(within(detailsSection).getByText('Published')).toBeTruthy();
		expect(within(detailsSection).getByText('Traditional')).toBeTruthy();
		expect(within(detailsSection).getByText('2030-01-01')).toBeTruthy();
		expect(within(detailsSection).getByText('2030-01-02')).toBeTruthy();
		expect(
			within(detailsSection)
				.getByTestId('learning-status')
				.getAttribute('data-size')
		).toBe('sm');
		expect(within(detailsSection).queryByTestId('learning-summary')).toBeNull();
		expect(within(summaryPanel).getByTestId('learning-summary')).toBeTruthy();
		expect(within(summaryPanel).getByRole('heading', { name: 'Learning Summary' })).toBeTruthy();
		expect(within(summaryPanel).getByRole('button', { name: 'View Roster' })).toBeTruthy();
		expect(within(summaryPanel).getAllByTestId('learning-status')).toHaveLength(1);
		expect(within(detailsSection).getByText('Available to')).toBeTruthy();
		expect(within(detailsSection).getByText('All active members')).toBeTruthy();
	});

	it('shows the song audience tags in Details', () => {
		const props = createProps();
		props.song.ensembles = [{ id: 2, name: 'Chamber Choir' }];
		props.song.member_users = [{ id: 3, name: 'Alex Singer' }];
		props.song.member_roles = [{ id: 4, name: 'Section Leader' }];
		props.song.member_voice_parts = [{ id: 5, title: 'Alto', colour: 'blue' }];
		props.song.member_singer_statuses = [{ memberable_id: 'prospects' }];

		render(<Show {...props} />);

		const availableToLabel = screen.getByText('Available to');
		const availableTo = availableToLabel.parentElement;
		expect(availableTo.textContent).toContain('Alex Singer');
		expect(availableTo.textContent).toContain('Section Leader');
		expect(availableTo.textContent).toContain('Alto');
		expect(availableTo.textContent).toContain('Prospects');
		expect(availableTo.textContent).toContain('Chamber Choir');
		expect(availableTo.textContent.indexOf('Chamber Choir')).toBeLessThan(availableTo.textContent.indexOf('Alex Singer'));
	});

	it('hides Learning Summary from viewers without song update permission', () => {
		const props = createProps();
		props.song.can = {};

		render(<Show {...props} />);

		expect(screen.queryByTestId('learning-summary')).toBeNull();
		expect(screen.getByTestId('learning-status')).toBeTruthy();
	});

	it('offers a new thread form attached to the song', () => {
		const props = createProps();
		props.topicCategories = [{ id: 8, title: 'Announcements' }];

		render(<Show {...props} />);

		const form = screen.getByTestId('new-thread-form');
		expect(form.getAttribute('data-attachable-type')).toBe('song');
		expect(form.getAttribute('data-attachable-id')).toBe('1');
		expect(form.textContent).toContain('Announcements');
	});

	it('does not offer a new thread form without available channels', () => {
		render(<Show {...createProps()} topicCategories={[]} />);

		expect(screen.queryByTestId('new-thread-form')).toBeNull();
	});

	it('hides the discussion section when the forum feature is disabled', () => {
		useMediaQuery.mockReturnValue(false);
		usePage.mockReturnValue({ props: { can: {}, forumEnabled: false } });

		render(<Show {...createProps()} topicCategories={[{ id: 8, title: 'Announcements' }]} />);

		expect(screen.queryByRole('tab', { name: 'Discussion' })).toBeNull();
		expect(screen.queryByTestId('new-thread-form')).toBeNull();
	});

	it('orders mobile tabs as Description, Discussion, Details, Attachments, and Learning', () => {
		useMediaQuery.mockReturnValue(false);

		render(<Show {...createProps()} />);

		const tabs = screen.getAllByRole('tab');
		expect(tabs.map(tab => tab.textContent)).toEqual([
			'Description',
			'Discussion',
			'Details',
			'Attachments',
			'Learning',
		]);

		fireEvent.click(screen.getByRole('tab', { name: 'Description' }));
		expect(screen.getByRole('tabpanel').textContent).toContain('Song description');

		fireEvent.click(screen.getByRole('tab', { name: 'Details' }));
		expect(screen.getByRole('tabpanel').textContent).toContain('My Learning');

		fireEvent.click(screen.getByRole('tab', { name: 'Attachments' }));
		expect(screen.getByRole('tabpanel').textContent).toContain('Attachment list content');

		fireEvent.click(screen.getByRole('tab', { name: 'Learning' }));
		expect(screen.getByRole('tabpanel').textContent).toContain('Learning Summary');
	});
});
