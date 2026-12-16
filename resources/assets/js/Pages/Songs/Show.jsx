import React, { useContext, useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import TenantLayout from '../../Layouts/TenantLayout';
import {
	PageHeader,
	PageHeaderActions,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderMeta,
	PageHeaderTitle,
	PageHeaderTitleRow,
} from '../../components/PageHeader/PageHeader';
import PageTopBar, { PageActionsMenu, PageTopNavigation } from '../../components/PageTopBar';
import ActionMenuItem from '../../components/ActionMenu/ActionMenuItem';
import SongStatusTag from '../../components/SongStatusTag';
import PitchButton from '../../components/PitchButton';
import SongAttachmentList from '../../components/SongAttachment/SongAttachmentList';
import LearningSummary from '../../components/Song/LearningSummary';
import MyLearningStatus from '../../components/Song/MyLearningStatus';
import SongCategoryTag from '../../components/Song/SongCategoryTag';
import AppHead from '../../components/AppHead';
import DateTag from '../../components/DateTag';
import DeleteDialog from '../../components/DeleteDialog';
import Pdf from '../../components/Song/Pdf';
import { useMediaQuery } from 'react-responsive';
import { PlayerContext } from '../../contexts/player-context';
import SongStatus from '../../SongStatus';
import Icon from '../../components/Icon';
import Prose from '../../components/Prose';
import SimplePanel from '../../components/SimplePanel';
import SectionLayout from '../../components/SectionLayout';
import EmptyState from '../../components/EmptyState';
import useRoute from '../../hooks/useRoute';
import { useInstrument } from '../../hooks/useInstrument';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import { DetailList, DetailListItem } from '../Singers/components/DetailList';
import CompactTopicForm from '../Forum/Topics/CompactTopicForm';
import AttachedTopicList from '../Forum/Topics/AttachedTopicList';
import MemberTargetSummary from '../../components/MemberTargetSummary';

const Show = ({
	song,
	attachment_types,
	status_count,
	voice_parts_count,
	discussionTopics = [],
	topicCategories = [],
	mentionableSingersByCategory = {},
	setSidebarOpen,
	can,
}) => {
	const { route } = useRoute();
	const { props: pageProps } = usePage();
	const permissions = can ?? pageProps.can ?? {};

	const player = useContext(PlayerContext);

	const [instrument, setInstrument] = useInstrument();

	const isMobile = useMediaQuery({ query: '(max-width: 1023px)' });
	const isDesktop = useMediaQuery({ query: '(min-width: 1024px)' });
	const isCompactDesktop = useMediaQuery({ query: '(min-width: 1024px) and (max-width: 1279px)' });

	const [deleteDialogIsOpen, setDeleteDialogIsOpen] = useState(false);
	const actions = [
		{
			label: 'Edit',
			icon: 'edit',
			href: route('songs.edit', { song }),
			can: 'update_song',
			weight: 'outline',
		},
		{
			label: 'Delete',
			icon: 'trash',
			onClick: () => setDeleteDialogIsOpen(true),
			intent: 'danger',
			can: 'delete_song',
		},
	].filter(action => song.can[action.can] || permissions[action.can]);
	const [currentPdf, setCurrentPdf] = useState(() => {
		if (isMobile) {
			return null;
		}
		if (!attachment_types['sheet-music']) {
			return null;
		}
		return attachment_types['sheet-music'][0];
	});

	const showPdf = attachment => {
		setCurrentPdf(attachment);

		if (isMobile || isCompactDesktop) {
			player.setShowFullscreen(true);
		}
	};

	const openFullscreen = () => player.setShowFullscreen(true);
	const closeFullscreen = () => player.setShowFullscreen(false);
	const closeFullscreenMobile = () => {
		player.setShowFullscreen(false);

		if (isMobile || isCompactDesktop) {
			setCurrentPdf(null);
		}
	};

	useEffect(() => {
		return () => {
			closeFullscreenMobile();
		};
	}, []);

	const breadcrumbs = [
		{ name: 'Songs', url: route('songs.index') },
		{ name: song.title, url: route('songs.show', { song }) },
	];
	return (
		<>
			<AppHead title={`${song.title} - Songs`} />

			{player.showFullscreen ? (
				<Pdf
					filename={currentPdf?.download_url}
					isFullscreen={player.showFullscreen}
					openFullscreen={openFullscreen}
					closeFullscreen={closeFullscreenMobile}
					pitch={song.pitch.split('/')[0]}
					instrument={instrument}
					setInstrument={setInstrument}
				/>
			) : (
				<>
					<PageTopBar setSidebarOpen={setSidebarOpen}>
						<PageTopNavigation breadcrumbs={breadcrumbs}></PageTopNavigation>
						<PageActionsMenu>
							{actions.map((action, key) => (
								<ActionMenuItem
									key={key}
									url={action.href}
									onClick={action.onClick}
									intent={action.intent}
								>
									<Icon icon={action.icon} mr />
									{action.label}
								</ActionMenuItem>
							))}
						</PageActionsMenu>
					</PageTopBar>
					<PageHeader>
						<PageHeaderContent>
							<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
							<PageHeaderTitleRow>
								<PageHeaderTitle>{song.title}</PageHeaderTitle>
								<PageHeaderActions>
									{actions.map((action, key) => (
										<Button key={key} {...action} size="md" weight={action.weight ?? 'clear'}>
											<Icon icon={action.icon} mr />
											{action.label}
										</Button>
									))}
								</PageHeaderActions>
							</PageHeaderTitleRow>
							<PageHeaderMeta>
								<PitchButton instrument={instrument} note={song.pitch.split('/')[0]} size="md" />
								<SongStatusTag status={new SongStatus(song.status.slug)} withLabel />
								{song.categories.length > 0 && (
									<div className="space-x-1.5 flex items-center">
										{song.categories.map(category => (
											<React.Fragment key={category.id}>
												<SongCategoryTag category={category} />
											</React.Fragment>
										))}
									</div>
								)}
								{song.ensembles.length > 0 && (
									<div className="space-x-1.5 flex items-center">
										{song.ensembles.map(ensemble => (
											<span
												key={ensemble.id}
												className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800"
											>
												{ensemble.name}
											</span>
										))}
									</div>
								)}
								{!!song.show_for_prospects && (
									<div>
										<Icon icon="microphone-stand" mr className="text-sm text-emerald-500" />
										<span className="text-sm font-medium text-gray-500 truncate">
											Audition Song
										</span>
									</div>
								)}
							</PageHeaderMeta>
						</PageHeaderContent>
					</PageHeader>
					<DeleteDialog
						title="Delete Song"
						url={route('songs.destroy', { song })}
						isOpen={deleteDialogIsOpen}
						setIsOpen={setDeleteDialogIsOpen}
					>
						Are you sure you want to delete this song? All of its attachments will be permanently removed
						from our servers forever. This action cannot be undone.
					</DeleteDialog>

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
											className: 'col-span-3 min-w-0 overflow-y-auto',
											sections: ['description', 'discussion'],
										},
										{
											id: 'details',
											className: 'col-span-2 min-w-0 overflow-y-auto',
											sections: ['details', 'learning'],
										},
									],
								},
								{
									id: 'music',
									title: 'Music',
									className:
										'grid h-full min-h-0 grid-cols-3 xl:grid-cols-5 divide-x divide-gray-300',
									columns: [
										{
											id: 'attachments',
											className: 'col-span-1 xl:col-span-2 flex min-h-0 flex-col overflow-hidden',
											sections: ['attachments'],
										},
										{
											id: 'viewer',
											className:
												'col-span-2 xl:col-span-3 flex min-w-0 min-h-0 flex-col overflow-hidden',
											sections: ['sheet-music'],
										},
									],
								},
							],
						}}
						sections={[
							{
								id: 'description',
								column: 'details',
								className: 'xl:min-h-0 xl:flex-1 xl:overflow-y-auto',
								title: 'Description',
								show: true,
								content: <SongDescription description={song.description} />,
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
												fixedAttachable={{ id: song.id, type: 'song', title: song.title }}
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
								content: <SongDetails song={song} instrument={instrument} />,
							},
							{
								id: 'attachments',
								column: 'attachments',
								className: 'min-h-0 flex-1 overflow-hidden',
								title: 'Attachments',
								hideTitleOnDesktop: true,
								show: true,
								content: (
									<>
										<SongAttachmentList
											attachmentTypes={attachment_types}
											song={song}
											currentPdf={currentPdf}
											setCurrentPdf={showPdf}
											player={player}
										/>
									</>
								),
							},
							{
								id: 'sheet-music',
								column: 'viewer',
								className: 'flex min-h-0 flex-1 flex-col',
								show: isDesktop && !player.showFullscreen,
								showOnMobile: false,
								content: !!currentPdf ? (
									<Pdf
										filename={currentPdf?.download_url}
										isFullscreen={player.showFullscreen}
										openFullscreen={openFullscreen}
										closeFullscreen={closeFullscreen}
										pitch={song.pitch.split('/')[0]}
										instrument={instrument}
										setInstrument={setInstrument}
									/>
								) : (
									<EmptyState
										title="No sheet music"
										description={
											<>
												This prime location is reserved for displaying your sheet music. <br />
												It looks like you don't have any yet for this song.
											</>
										}
										actionDescription={
											song.can['update_song']
												? 'To add some, use the "Add Attachment" form on the left.'
												: null
										}
										icon="file-pdf"
									/>
								),
							},
							{
								id: 'learning',
								column: 'details',
								title: 'Learning',
								hideTitleOnDesktop: true,
								show: Boolean(song.can['update_song']),
								content: (
									<>
										<div className="py-2 px-4 bg-gray-100 border-b border-gray-200 flex items-center justify-between gap-2">
											<h3 className="font-semibold text-gray-700">Learning Summary</h3>
											<EditLearningSummaryButton song={song} />
										</div>
										<LearningSummary
											status_count={status_count}
											voice_parts_count={voice_parts_count}
											song={song}
										/>
									</>
								),
							},
						]}
					/>
				</>
			)}
		</>
	);
};

Show.layout = page => <TenantLayout children={page} />;

export default Show;

const SongDescription = ({ description }) => (
	<SimplePanel>
		<Prose content={description ?? 'No description'} className="mb-8" />
	</SimplePanel>
);

const SongDetails = ({ song, instrument }) => (
	<SimplePanel>
		<DetailList gridCols="grid-cols-2">
			<DetailListItem label="Pitch">
				<PitchButton instrument={instrument} note={song.pitch.split('/')[0]} size="sm" />
			</DetailListItem>
			<DetailListItem label="My Learning">
				<MyLearningStatus song={song} size="sm" />
			</DetailListItem>
			<DetailListItem label="Status">
				<SongStatusTag status={new SongStatus(song.status.slug)} withLabel />
			</DetailListItem>
			<DetailListItem label="Category">
				<div className="flex flex-wrap gap-1.5">
					{song.categories.length > 0
						? song.categories.map(category => <SongCategoryTag key={category.id} category={category} />)
						: 'None'}
				</div>
			</DetailListItem>
			<DetailListItem label="Created">
				<DateTag icon="pencil" date={song.created_at} />
			</DetailListItem>
			<DetailListItem label="Updated">
				<DateTag icon="pencil" date={song.updated_at} />
			</DetailListItem>
			<DetailListItem label="Available to">
				<MemberTargetSummary
					ensembles={song.ensembles}
					member_users={song.member_users}
					member_roles={song.member_roles}
					member_voice_parts={song.member_voice_parts}
					member_singer_statuses={song.member_singer_statuses}
				/>
			</DetailListItem>
		</DetailList>
	</SimplePanel>
);

const EditLearningSummaryButton = ({ song }) => {
	const { route } = useRoute();

	return (
		<ButtonLink intent="primary" weight="solid" size="sm" href={route('songs.singers.index', { song })}>
			<Icon icon="clipboard-list" />
			View Roster
		</ButtonLink>
	);
};
