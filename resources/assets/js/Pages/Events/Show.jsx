import React, { useState } from 'react';
import TenantLayout from '../../Layouts/TenantLayout';
import {
	PageHeader,
	PageHeaderActions,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderLink,
	PageHeaderLinks,
	PageHeaderMeta,
	PageHeaderTitle,
	PageHeaderTitleRow,
} from '../../components/PageHeader/PageHeader';
import PageTopBar, { PageActionsMenu, PageTopNavigation } from '../../components/PageTopBar';
import ActionMenuItem from '../../components/ActionMenu/ActionMenuItem';
import Button from '../../components/inputs/ButtonV2';
import AppHead from '../../components/AppHead';
import DateTag from '../../components/DateTag';
import EventTypeBadge from '../../components/EventTypeBadge';
import RsvpSummary from '../../components/Event/RsvpSummary';
import AttendanceSummary from '../../components/Event/AttendanceSummary';
import { usePage } from '@inertiajs/react';
import Icon from '../../components/Icon';
import EditRepeatingEventDialog from '../../components/Event/EditRepeatingEventDialog';
import DeleteDialog from '../../components/DeleteDialog';
import Prose from '../../components/Prose';
import SimplePanel from '../../components/SimplePanel';
import SectionLayout from '../../components/SectionLayout';
import EventSchedule from '../../components/Event/EventSchedule';
import useRoute from '../../hooks/useRoute';
import { DateTime } from 'luxon';
import RsvpDropdown from '../../components/Event/RsvpDropdown';
import AddToCalendarDropdown from '../../components/Event/AddToCalendarDropdown';
import SelfCheckInDialog from '../../components/Event/SelfCheckInDialog';
import Badge from '../../components/Badge';
import { DetailList, DetailListItem } from '../Singers/components/DetailList';
import RsvpTag from '../../components/Event/RsvpTag';
import CompactTopicForm from '../Forum/Topics/CompactTopicForm';
import AttachedTopicList from '../Forum/Topics/AttachedTopicList';
import MemberTargetSummary from '../../components/MemberTargetSummary';

const Show = ({
	event,
	discussionTopics = [],
	rsvpCount,
	voicePartsRsvpCount,
	attendanceCount,
	voicePartsAttendanceCount,
	addToCalendarLinks,
	individualCheckInUrl,
	topicCategories = [],
	mentionableSingersByCategory = {},
	setSidebarOpen,
}) => {
	const [deleteDialogIsOpen, setDeleteDialogIsOpen] = useState(false);
	const [editDialogIsOpen, setEditDialogIsOpen] = useState(false);
	const [checkInDialogIsOpen, setCheckInDialogIsOpen] = useState(false);

	const { route } = useRoute();
	const { props: pageProps } = usePage();
	const canSeeAttendance = Boolean(pageProps.can['list_attendances'] || pageProps.can['create_attendance']);
	const links = [
		{
			label: 'Launch Kiosk',
			icon: 'calendar-check',
			href: route('events.kiosk-check-ins.index', { event }),
			can: 'create_attendance',
		},
		{
			label: 'Show QR Code',
			icon: 'qrcode',
			onClick: () => setCheckInDialogIsOpen(true),
			can: 'create_attendance',
		},
	].filter(action => event.can[action.can] || pageProps.can[action.can]);
	const actions = [
		{
			label: 'Edit',
			icon: 'edit',
			href: event.is_repeating ? undefined : route('events.edit', { event }),
			onClick: event.is_repeating ? () => setEditDialogIsOpen(true) : undefined,
			weight: 'outline',
			can: 'update_event',
		},
		{ label: 'Duplicate', icon: 'copy', href: route('events.clone', { event }), can: 'create_event' },
		{
			label: 'Delete',
			icon: 'trash',
			onClick: () => setDeleteDialogIsOpen(true),

			intent: 'danger',
			can: 'delete_event',
		},
	].filter(action => event.can[action.can] || pageProps.can[action.can]);

	const breadcrumbs = [
		{ name: 'Events', url: route('events.index') },
		{ name: event.title, url: route('events.show', { event }) },
	];

	return (
		<>
			<AppHead title={`${event.title} - Events`} />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation breadcrumbs={breadcrumbs}>
					<PageActionsMenu>
						{[...actions, ...links].map(action => (
							<ActionMenuItem
								key={action.label}
								url={action.href}
								onClick={action.onClick}
								intent={action.intent}
							>
								<Icon icon={action.icon} mr />
								{action.label}
							</ActionMenuItem>
						))}
					</PageActionsMenu>
				</PageTopNavigation>
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<span className="flex items-center">
								{event.title}
								{event.is_repeating && (
									<Icon icon={event.is_repeat_parent ? 'repeat-1' : 'repeat'} className="ml-1.5" />
								)}
							</span>
						</PageHeaderTitle>
						{links.length > 0 && (
							<PageHeaderLinks>
								{links.map(action => (
									<PageHeaderLink key={action.label} {...action}>
										{action.label}
									</PageHeaderLink>
								))}
							</PageHeaderLinks>
						)}
						<PageHeaderActions>
							{actions.map(action => (
								<Button key={action.label} {...action} size="md" weight={action.weight ?? 'clear'}>
									<Icon icon={action.icon} />
									{action.label}
								</Button>
							))}
						</PageHeaderActions>
					</PageHeaderTitleRow>
					<PageHeaderMeta>
						{DateTime.fromISO(event.start_date).hasSame(DateTime.fromISO(event.end_date), 'day') ? (
							<div className="text-lg font-bold">
								<Icon icon="calendar-day" type="regular" mr className="text-gray-500" />
								<span>{DateTime.fromISO(event.start_date).toLocaleString(DateTime.DATETIME_MED)}</span>
								{' - '}
								<span>{DateTime.fromISO(event.end_date).toLocaleString(DateTime.TIME_SIMPLE)}</span>
							</div>
						) : (
							<div className="text-lg font-bold flex items-center">
								<Icon icon="calendar-day" type="regular" mr />
								<div>
									<span className="whitespace-nowrap">
										{DateTime.fromISO(event.start_date).toLocaleString(DateTime.DATETIME_MED)}
									</span>
									{' - '}
									<span className="whitespace-nowrap">
										{DateTime.fromISO(event.end_date).toLocaleString(DateTime.DATETIME_MED)}
									</span>
								</div>
							</div>
						)}
						<DateTag label="Arrive" date={event.call_time} format="TIME_SIMPLE" />
						<div>
							<EventTypeBadge eventTypeName={event.type.title} />
						</div>
						{event.ensembles.length > 0 && (
							<div className="space-x-1.5 flex items-center">
								{event.ensembles.map(ensemble => (
									<Badge key={ensemble.id} colour="bg-blue-100 text-blue-800">
										{ensemble.name}
									</Badge>
								))}
							</div>
						)}
					</PageHeaderMeta>
				</PageHeaderContent>
			</PageHeader>

			<DeleteDialog
				title="Delete Event"
				url={route('events.destroy', { event })}
				isOpen={deleteDialogIsOpen}
				setIsOpen={setDeleteDialogIsOpen}
			>
				Are you sure you want to delete this event? This action cannot be undone.
			</DeleteDialog>

			<EditRepeatingEventDialog isOpen={editDialogIsOpen} setIsOpen={setEditDialogIsOpen} event={event} />

			<SelfCheckInDialog
				individualCheckInUrl={individualCheckInUrl}
				isOpen={checkInDialogIsOpen}
				setIsOpen={setCheckInDialogIsOpen}
			/>

			<SectionLayout
				layout={{
					className: 'flex h-full min-h-0 flex-col',
					desktopTabLayouts: [
						{
							id: 'summary',
							title: 'Summary',
							className: 'grid h-full min-h-0 grid-cols-5 divide-x divide-gray-300',
							columns: [
								{
									id: 'description',
									className: 'min-w-0 overflow-y-auto col-span-3',
									sections: ['description', 'discussion'],
								},
								{
									id: 'details',
									className: 'min-w-0 divide-y divide-gray-300 overflow-y-auto col-span-2',
									sections: ['details', 'rsvps', 'attendance'],
								},
							],
						},
						{
							id: 'schedule',
							title: 'Schedule/Songs',
							className: 'grid h-full min-h-0 grid-cols-1',
							columns: [{ id: 'schedule', className: 'min-w-0 overflow-y-auto', sections: ['schedule'] }],
						},
					],
				}}
				sections={[
					{
						id: 'description',
						title: 'Description',
						show: true,
						content: <EventDescription event={event} />,
					},
					{
						id: 'discussion',
						title: 'Discussion',
						show: pageProps.forumEnabled === true,
						className: 'bg-gray-50',
						content: (
							<>
								{topicCategories.length > 0 && (
									<CompactTopicForm
									fixedAttachable={{ id: event.id, type: 'event', title: event.title }}
									topicCategories={topicCategories}
									mentionableSingersByCategory={mentionableSingersByCategory}
								/>
								)}
								<AttachedTopicList topics={discussionTopics} />
							</>
						),
					},
					{
						id: 'details',
						title: 'Details',
						show: true,
						content: (
							<EventDetails
								event={event}
								timezone={pageProps.tenant.timezone_label}
								addToCalendarLinks={addToCalendarLinks}
							/>
						),
					},
					{
						id: 'schedule',
						title: 'Schedule',
						hideTitleOnDesktop: true,
						show: true,
						content: <EventSchedule event={event} />,
					},
					{
						id: 'rsvps',
						title: 'RSVPs',
						hideTitleOnDesktop: true,
						show: pageProps.can['list_attendances'],
						showOnMobile: false,
						content: (
							<RsvpSectionContent
								event={event}
								rsvpCount={rsvpCount}
								voicePartsRsvpCount={voicePartsRsvpCount}
							/>
						),
					},
					{
						id: 'attendance',
						title: 'Attendance',
						hideTitleOnDesktop: true,
						show: canSeeAttendance,
						content: (
							<AttendanceSectionContent
								event={event}
								attendanceCount={attendanceCount}
								voicePartsAttendanceCount={voicePartsAttendanceCount}
							/>
						),
						mobileContent: (
							<>
								{pageProps.can['list_attendances'] && (
									<>
										<hr className="border-gray-200" />
										<RsvpSectionContent
											event={event}
											rsvpCount={rsvpCount}
											voicePartsRsvpCount={voicePartsRsvpCount}
										/>
									</>
								)}
								{pageProps.can['create_attendance'] && (
									<>
										<hr className="border-gray-200" />
										<AttendanceSectionContent
											event={event}
											attendanceCount={attendanceCount}
											voicePartsAttendanceCount={voicePartsAttendanceCount}
										/>
									</>
								)}
							</>
						),
					},
				]}
			/>
		</>
	);
};

Show.layout = page => <TenantLayout children={page} />;

export default Show;

const EventDetails = ({ event, timezone, addToCalendarLinks }) => (
	<SimplePanel>
		<EventDetailsContent event={event} timezone={timezone} addToCalendarLinks={addToCalendarLinks} />
	</SimplePanel>
);

const EventDetailsContent = ({ event, timezone, addToCalendarLinks }) => (
	<>
		<DetailList gridCols="sm:grid-cols-2">
			<DetailListItem label="Date/Time">
				{DateTime.fromISO(event.start_date).hasSame(DateTime.fromISO(event.end_date), 'day') ? (
					<div className="font-bold">
						<Icon icon="calendar-day" type="regular" mr className="text-gray-500" />
						<span>{DateTime.fromISO(event.start_date).toLocaleString(DateTime.DATETIME_MED)}</span>
						{' - '}
						<span>{DateTime.fromISO(event.end_date).toLocaleString(DateTime.TIME_SIMPLE)}</span>
					</div>
				) : (
					<div className="font-bold flex items-center">
						<Icon icon="calendar-day" type="regular" mr />
						<div>
							<span className="whitespace-nowrap">
								{DateTime.fromISO(event.start_date).toLocaleString(DateTime.DATETIME_MED)}
							</span>
							{' - '}
							<span className="whitespace-nowrap">
								{DateTime.fromISO(event.end_date).toLocaleString(DateTime.DATETIME_MED)}
							</span>
						</div>
					</div>
				)}
				<DateTag date={event.call_time} format="TIME_SIMPLE" label="Arrive" />
			</DetailListItem>
			{event.is_repeating ? (
				<DetailListItem label="Repeat">
					<div>
						<Icon icon="repeat" mr className="text-gray-400" />
						Every {event.repeat_frequency_unit} until{' '}
						{DateTime.fromISO(event.repeat_until).toLocaleString(DateTime.DATE_MED)}
					</div>
				</DetailListItem>
			) : (
				<div />
			)}
			<DetailListItem label="My Attendance">
				<div className="flex flex-col gap-1.5">
					{event.in_future ? (
						<>
							<RsvpDropdown event={event} size="sm" />
							<AddToCalendarDropdown urls={addToCalendarLinks} size="sm" />
						</>
					) : (
						<div>
							<div>
								<RsvpTag
									label={event.my_attendance.label}
									icon={event.my_attendance.icon}
									colour={event.my_attendance.colour}
								/>
							</div>
							<div>
								<RsvpTag
									label={event.my_rsvp.label}
									icon={event.my_rsvp.icon}
									colour={event.my_rsvp.colour}
								/>
							</div>
						</div>
					)}
				</div>
			</DetailListItem>
			<DetailListItem label="Location" colClass="col-span-1">
				<EventLocationContent event={event} showHeading={false} />
			</DetailListItem>
			<DetailListItem label="Available to">
				<MemberTargetSummary
					ensembles={event.ensembles}
					member_users={event.member_users}
					member_roles={event.member_roles}
					member_voice_parts={event.member_voice_parts}
				/>
			</DetailListItem>
			<DetailListItem label="Editing">
				<DateTag icon="pencil" date={event.created_at} label="Created" />
				<DateTag icon="pencil" date={event.updated_at} label="Updated" />
			</DetailListItem>
			<DetailListItem label="Choir Timezone">{timezone}</DetailListItem>
		</DetailList>
	</>
);

const EventDescription = ({ event }) => (
	<SimplePanel>
		<EventDescriptionContent event={event} showHeading={false} />
	</SimplePanel>
);

const EventDescriptionContent = ({ event, showHeading = true }) => (
	<>
		{showHeading && <h3 className="pt-4 font-semibold text-gray-700">Description</h3>}
		<Prose content={event.description} className="mb-8" />
	</>
);

const EventLocationContent = ({ event, showHeading = true }) => {
	const locationQuery = [event.location_name, event.location_address].filter(Boolean).join(', ');
	const mapsQuery = locationQuery || event.location_place_id;
	const googleMapsUrl = mapsQuery
		? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}${
				event.location_place_id ? `&query_place_id=${encodeURIComponent(event.location_place_id)}` : ''
		  }`
		: null;

	return (
		<>
			{showHeading && <h3 className="pt-4 font-semibold text-gray-700">Location</h3>}
			<p>
				<strong>{event.location_name}</strong>
			</p>
			<p>{event.location_address}</p>
			{googleMapsUrl && (
				<p>
					<a
						href={googleMapsUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex items-center gap-1 text-purple-600 hover:text-purple-800 hover:underline"
					>
						Open in Maps
						<Icon icon="external-link" type="regular" size="text-xs" />
					</a>
				</p>
			)}
		</>
	);
};

const RsvpSectionContent = ({ event, rsvpCount, voicePartsRsvpCount }) => (
	<>
		<div className="py-2 px-4 bg-gray-100 border-b border-gray-200 flex items-center justify-between gap-2">
			<h3 className="font-semibold text-gray-700">RSVPs</h3>
			<ViewRsvpsButton event={event} />
		</div>

		<RsvpSummary event={event} rsvpCount={rsvpCount} voicePartsRsvpCount={voicePartsRsvpCount} />
	</>
);

const AttendanceSectionContent = ({ event, attendanceCount, voicePartsAttendanceCount }) => (
	<>
		<div className="py-2 px-4 bg-gray-100 border-b border-gray-200 flex items-center justify-between gap-2">
			<h3 className="font-semibold text-gray-700">Attendance</h3>
			<EditAttendanceButton event={event} />
		</div>

		<AttendanceSummary
			event={event}
			attendanceCount={attendanceCount}
			voicePartsAttendanceCount={voicePartsAttendanceCount}
		/>
	</>
);

const ViewRsvpsButton = ({ event }) => {
	const { route } = useRoute();

	return (
		<Button intent="primary" weight="solid" size="sm" href={route('events.rsvps.index', { event })}>
			<Icon icon="clipboard-list" />
			View Roster
		</Button>
	);
};

const EditAttendanceButton = ({ event }) => {
	const { route } = useRoute();

	return (
		<Button intent="primary" weight="solid" size="sm" href={route('events.attendances.index', { event })}>
			<Icon icon="clipboard-list" />
			View Roster
		</Button>
	);
};
