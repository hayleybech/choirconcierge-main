import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, vi } from 'vitest';
import { usePage } from '@inertiajs/react';
import { useMediaQuery } from 'react-responsive';
import Show from './Show';

vi.mock('@inertiajs/react', () => ({
	usePage: vi.fn(),
}));

vi.mock('react-responsive', () => ({
	useMediaQuery: vi.fn(),
}));

vi.mock('../../Layouts/TenantLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../components/ActionMenu/ActionMenuItem', () => ({
	default: ({ children }) => <button>{children}</button>,
}));
vi.mock('../../components/Badge', () => ({ default: ({ children }) => <span>{children}</span> }));
vi.mock('../../components/DateTag', () => ({
	default: ({ date, label }) => (
		<span>
			{label ? `${label}: ` : ''}
			{date}
		</span>
	),
}));
vi.mock('../../components/DeleteDialog', () => ({ default: () => null }));
vi.mock('../../components/Event/AttendanceSummary', () => ({ default: () => <div>Attendance summary</div> }));
vi.mock('../../components/Event/EditRepeatingEventDialog', () => ({ default: () => null }));
vi.mock('../../components/Event/EventSchedule', () => ({ default: () => <div>Schedule content</div> }));
vi.mock('../../components/EventTypeBadge', () => ({ default: () => null }));
vi.mock('../../components/Event/RsvpDropdown', () => ({
	default: ({ size }) => (
		<button data-testid="rsvp-dropdown" data-size={size}>
			RSVP
		</button>
	),
}));
vi.mock('../../components/Event/AddToCalendarDropdown', () => ({
	default: ({ size }) => (
		<button data-testid="calendar-dropdown" data-size={size}>
			Add To Calendar
		</button>
	),
}));
vi.mock('../../components/Event/RsvpSummary', () => ({ default: () => <div>RSVP summary</div> }));
vi.mock('../../components/Event/SelfCheckInDialog', () => ({ default: () => null }));
vi.mock('../../components/GoogleMap', () => ({ default: () => <div>Event map</div> }));
vi.mock('../../components/Icon', () => ({ default: ({ icon }) => <i data-icon={icon} /> }));
vi.mock('../../components/PageHeader/PageHeader', () => ({
	PageHeader: ({ children }) => <header>{children}</header>,
	PageHeaderActions: ({ children }) => <div>{children}</div>,
	PageHeaderBreadcrumbs: () => null,
	PageHeaderContent: ({ children }) => <div>{children}</div>,
	PageHeaderLink: ({ children }) => <div>{children}</div>,
	PageHeaderLinks: ({ children }) => <div>{children}</div>,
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
vi.mock('../../components/inputs/ButtonV2', () => ({
	default: ({ children }) => <button>{children}</button>,
}));
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));

const createProps = () => ({
	event: {
		id: 1,
		title: 'Spring rehearsal',
		start_date: '2030-04-15T18:00:00Z',
		end_date: '2030-04-15T20:00:00Z',
		call_time: '2030-04-15T17:30:00Z',
		in_future: true,
		type: { title: 'Rehearsal' },
		ensembles: [],
		is_repeating: false,
		description: 'Event description',
		created_at: '2030-01-01T00:00:00Z',
		updated_at: '2030-01-02T00:00:00Z',
		location_name: 'Choir Hall',
		location_address: '1 Music Lane',
		location_place_id: null,
		activities: [],
		can: {},
	},
	rsvpCount: 0,
	voicePartsRsvpCount: {},
	attendanceCount: 0,
	voicePartsAttendanceCount: {},
	addToCalendarLinks: [],
	individualCheckInUrl: '',
});

	describe('Events/Show', () => {
	beforeEach(() => {
		usePage.mockReturnValue({ props: { tenant: { timezone_label: 'UTC' }, can: {}, forumEnabled: true } });
		useMediaQuery.mockReturnValue(true);
	});

	it.each([
		[
			'without a Place ID',
			null,
			'https://www.google.com/maps/search/?api=1&query=Choir%20Hall%2C%201%20Music%20Lane',
		],
		[
			'with a Place ID',
			'place id/123',
			'https://www.google.com/maps/search/?api=1&query=Choir%20Hall%2C%201%20Music%20Lane&query_place_id=place%20id%2F123',
		],
	])('links the event location to Google Maps %s', (name, placeId, expectedUrl) => {
		const props = createProps();
		props.event.location_place_id = placeId;

		render(<Show {...props} />);

		const mapsLink = screen.getByRole('link', { name: 'Open in Maps' });
		expect(mapsLink.getAttribute('href')).toBe(expectedUrl);
		expect(mapsLink.getAttribute('target')).toBe('_blank');
		expect(mapsLink.getAttribute('rel')).toBe('noopener noreferrer');
		expect(mapsLink.querySelector('[data-icon="external-link"]')).toBeTruthy();
	});

	it('does not show a maps link when the event has no location', () => {
		const props = createProps();
		props.event.location_name = '';
		props.event.location_address = '';

		render(<Show {...props} />);

		expect(screen.queryByRole('link', { name: 'Open in Maps' })).toBeNull();
	});

	it('offers a new thread form attached to the event', () => {
		const props = createProps();
		props.topicCategories = [{ id: 8, title: 'Announcements' }];

		render(<Show {...props} />);

		const form = screen.getByTestId('new-thread-form');
		expect(form.getAttribute('data-attachable-type')).toBe('event');
		expect(form.getAttribute('data-attachable-id')).toBe('1');
		expect(form.textContent).toContain('Announcements');
	});

	it('does not offer a new thread form without available channels', () => {
		render(<Show {...createProps()} topicCategories={[]} />);

		expect(screen.queryByTestId('new-thread-form')).toBeNull();
	});

	it('hides the discussion section when the forum feature is disabled', () => {
		useMediaQuery.mockReturnValue(false);
		usePage.mockReturnValue({
			props: { tenant: { timezone_label: 'UTC' }, can: {}, forumEnabled: false },
		});

		render(<Show {...createProps()} topicCategories={[{ id: 8, title: 'Announcements' }]} />);

		expect(screen.queryByRole('tab', { name: 'Discussion' })).toBeNull();
		expect(screen.queryByTestId('new-thread-form')).toBeNull();
	});

	it('shows RSVP and attendance as summary siblings of details on desktop', () => {
		usePage.mockReturnValue({
			props: {
				tenant: { timezone_label: 'UTC' },
				can: { list_attendances: true, create_attendance: true },
				forumEnabled: true,
			},
		});

		render(<Show {...createProps()} />);

		const tabs = screen.getAllByRole('tab');
		expect(tabs.map(tab => tab.textContent)).toEqual(['Summary', 'Schedule/Songs']);

		const summaryPanel = screen.getByRole('tabpanel');
		const detailsHeading = within(summaryPanel).getByRole('heading', { name: 'Details' });
		const detailsSection = detailsHeading.parentElement.parentElement;
		const detailsColumn = detailsSection.parentElement;
		const detailLabels = Array.from(detailsSection.querySelectorAll('dt'), term => term.textContent);
		const timezoneLabel = Array.from(detailsSection.querySelectorAll('dt')).find(
			term => term.textContent === 'Choir Timezone'
		);
		expect(detailLabels).toEqual([
			'Date/Time',
			'My Attendance',
			'Location',
			'Available to',
			'Editing',
			'Choir Timezone',
		]);
		expect(timezoneLabel.nextElementSibling.textContent).toBe('UTC');
		expect(within(detailsSection).getByText('Created: 2030-01-01T00:00:00Z')).toBeTruthy();
		expect(within(detailsSection).getByText('Updated: 2030-01-02T00:00:00Z')).toBeTruthy();
		expect(
			within(detailsSection)
				.getByTestId('rsvp-dropdown')
				.getAttribute('data-size')
		).toBe('sm');
		expect(screen.getAllByTestId('rsvp-dropdown')).toHaveLength(1);
		expect(screen.getAllByTestId('calendar-dropdown')).toHaveLength(1);
		expect(
			within(detailsSection)
				.getByTestId('calendar-dropdown')
				.getAttribute('data-size')
		).toBe('sm');
		const descriptionHeading = within(summaryPanel).getByRole('heading', { name: 'Description' });
		expect(within(descriptionHeading.parentElement.parentElement).queryByText(/Created:/)).toBeNull();
		expect(within(detailsColumn).getByRole('heading', { name: 'RSVPs' })).toBeTruthy();
		expect(within(detailsColumn).getByRole('heading', { name: 'Attendance' })).toBeTruthy();
		expect(within(summaryPanel).getAllByRole('heading', { name: 'Description' })).toHaveLength(1);
		expect(within(summaryPanel).getByText('Event description')).toBeTruthy();
		expect(within(summaryPanel).getByText('Choir Hall')).toBeTruthy();
		expect(within(detailsColumn).getByText('RSVP summary')).toBeTruthy();
		expect(within(detailsColumn).getByText('Attendance summary')).toBeTruthy();

		fireEvent.click(screen.getByRole('tab', { name: 'Schedule/Songs' }));
		const schedulePanel = screen.getByRole('tabpanel');
		expect(schedulePanel.textContent).toContain('Schedule content');
		expect(within(schedulePanel).queryByRole('heading', { name: 'Schedule' })).toBeNull();
		expect(schedulePanel.textContent).not.toContain('Event description');
	});

	it('does not show an attendance tab for a regular singer on desktop', () => {
		render(<Show {...createProps()} />);

		expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Summary', 'Schedule/Songs']);
		expect(screen.getByText('My Attendance')).toBeTruthy();
		expect(screen.getByTestId('rsvp-dropdown')).toBeTruthy();
		expect(screen.getByText('All active members')).toBeTruthy();
	});

	it('shows all event targeting tags in the Details area', () => {
		const props = createProps();
		props.event.ensembles = [{ id: 1, name: 'Chamber Choir' }];
		props.event.member_users = [{ id: 2, name: 'Alex Singer' }];
		props.event.member_roles = [{ id: 3, name: 'Section Leader' }];
		props.event.member_voice_parts = [{ id: 4, title: 'Alto', colour: 'blue' }];

		render(<Show {...props} />);

		const availableToLabel = screen.getByText('Available to');
		const availableTo = availableToLabel.nextElementSibling;
		expect(availableTo.textContent).toContain('Alex Singer');
		expect(availableTo.textContent).toContain('Section Leader');
		expect(availableTo.textContent).toContain('Alto');
		expect(availableTo.textContent).toContain('Chamber Choir');
		expect(availableTo.textContent.indexOf('Chamber Choir')).toBeLessThan(availableTo.textContent.indexOf('Alex Singer'));
		expect(availableTo.textContent).not.toContain('Available to all active members');
	});

	it('shows mobile Description and Details in separate tabs', () => {
		useMediaQuery.mockReturnValue(false);

		render(<Show {...createProps()} />);

		expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual([
			'Description',
			'Discussion',
			'Details',
			'Schedule',
		]);

		fireEvent.click(screen.getByRole('tab', { name: 'Description' }));
		expect(screen.getByRole('tabpanel').textContent).toContain('Event description');
		expect(screen.getByRole('tabpanel').querySelector('dt')).toBeNull();

		fireEvent.click(screen.getByRole('tab', { name: 'Details' }));
		const detailsPanel = screen.getByRole('tabpanel');
		expect(detailsPanel.querySelector('dt').textContent).toBe('Date/Time');
		expect(detailsPanel.textContent).toContain('My Attendance');
		expect(within(detailsPanel).getByText('Choir Hall')).toBeTruthy();
		expect(within(detailsPanel).getByRole('link', { name: 'Open in Maps' })).toBeTruthy();
		expect(within(detailsPanel).queryByText('Event description')).toBeNull();
		expect(
			within(detailsPanel)
				.getByTestId('rsvp-dropdown')
				.getAttribute('data-size')
		).toBe('sm');
		expect(
			within(detailsPanel)
				.getByTestId('calendar-dropdown')
				.getAttribute('data-size')
		).toBe('sm');

		expect(screen.queryByRole('tab', { name: 'Attendance' })).toBeNull();
	});

	it('keeps RSVP and attendance together in the mobile Attendance tab', () => {
		useMediaQuery.mockReturnValue(false);
		usePage.mockReturnValue({
			props: {
				tenant: { timezone_label: 'UTC' },
				can: { list_attendances: true, create_attendance: true },
				forumEnabled: true,
			},
		});

		render(<Show {...createProps()} />);

		expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual([
			'Description',
			'Discussion',
			'Details',
			'Schedule',
			'Attendance',
		]);
		fireEvent.click(screen.getByRole('tab', { name: 'Attendance' }));
		expect(screen.getByRole('tabpanel').textContent).toContain('RSVP summary');
		expect(screen.getByRole('tabpanel').textContent).toContain('Attendance summary');
	});
});
