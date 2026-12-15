import React, { useState } from 'react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import SectionLayout from '../../../components/SectionLayout';
import ButtonLink from '../../../components/inputs/ButtonLinkV2';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';
import ForumPageLayout from '../ForumPageLayout';
import DeleteChannelDialog from '../DeleteChannelDialog';
import TopicList from './TopicList';
import TopicListMobile from './TopicListMobile';
import ChannelName from '../ChannelName';
import ChannelOverviewSidebarSection from './ChannelOverviewSidebarSection';
import ChannelMembersSidebarSection from './ChannelMembersSidebarSection';
import PinnedPostSidebarSection from './PinnedPostSidebarSection';
import ChannelsSidebarSection from './ChannelsSidebarSection';

const Index = ({
	category,
	topicCategories = [],
	topics = [],
	canCreateTopic,
	canManageCategories = false,
	filter = 'all',
	search = '',
	view = 'latest',
	sort = 'created_at',
	sortDir = 'desc',
	author = '',
	selectedAuthor = null,
	groupByCategory = false,
	latestPinnedTopic = null,
	setSidebarOpen,
}) => {
	const { route } = useRoute();
	const [deletingCategory, setDeletingCategory] = useState(null);
	const editChannelUrl = category ? route('forum.categories.edit', { forum_category: category.id }) : null;
	const hasNoChannels = !category && topicCategories.length === 0;
	const actions = [
		...(canCreateTopic
			? [
					{
						label: category ? 'Start a thread' : 'Create a Thread',
						icon: 'plus',
						url: category
							? route('forum.categories.topics.create', { forum_category: category.id })
							: route('forum.topics.create'),
					},
			  ]
			: []),
		...(category && canManageCategories
			? [
					{
						label: 'Edit channel',
						icon: 'pencil',
						intent: 'secondary',
						url: editChannelUrl,
					},
					{
						label: 'Delete channel',
						icon: 'trash',
						intent: 'danger',
						weight: 'clear',
						onClick: () => setDeletingCategory(category),
					},
			  ]
			: []),
	];
	const sidebarSections = category
		? [
				{
					id: 'channel-overview',
					column: 'sidebar',
					title: 'Channel overview',
					headerBackgroundClassName: 'bg-gray-50',
					headerHorizontalPadding: 'px-4',
					action: canManageCategories && (
						<ButtonLink href={editChannelUrl} intent="secondary" weight="clear" size="sm">
							<Icon icon="pencil" /> Edit
						</ButtonLink>
					),
					content: <ChannelOverviewSidebarSection category={category} />,
					mobileContent: <ChannelOverviewSidebarSection category={category} mobile />,
				},
				{
					id: 'channel-members',
					column: 'sidebar',
					title: 'Channel members',
					headerBackgroundClassName: 'bg-gray-50',
					headerHorizontalPadding: 'px-4',
					action: canManageCategories && (
						<ButtonLink href={`${editChannelUrl}?tab=members`} intent="secondary" weight="clear" size="sm">
							<Icon icon="pencil" /> Edit
						</ButtonLink>
					),
					className: 'flex min-h-0 flex-1 flex-col',
					showOnMobile: false,
					content: <ChannelMembersSidebarSection category={category} />,
				},
		  ]
		: [];
	const pinnedPostSections =
		!category && latestPinnedTopic && (view === 'latest' || view === 'channels')
			? [
					{
						id: 'pinned-post',
						column: 'sidebar',
						title: 'Pinned post',
						headerBackgroundClassName: 'bg-gray-50',
						headerHorizontalPadding: 'px-4',
						content: <PinnedPostSidebarSection topic={latestPinnedTopic} />,
					},
			  ]
			: [];

	return (
		<>
			<AppHead title={category ? `# ${category.title}` : 'Threads'} />
			<ForumPageLayout
				titleIcon={category ? '' : 'comments'}
				title={category ? <ChannelName name={category.title} colour={category.colour} /> : 'Threads'}
				description={
					category ? 'Threads in this channel.' : 'Browse the latest threads from channels you can access.'
				}
				breadcrumbs={
					category
						? [
								{
									name: <ChannelName name={category.title} colour={category.colour} />,
									url: route('forum.categories.topics.index', { forum_category: category.id }),
								},
						  ]
						: []
				}
				headerLinks={
					category ? [] : [{ label: 'Channels', href: route('forum.categories.index'), icon: 'hashtag' }]
				}
				category={category}
				activeTab={view}
				filter={filter}
				search={search}
				author={author}
				selectedAuthor={selectedAuthor}
				sort={sort}
				sortDir={sortDir}
				flushContent
				actions={actions}
				setSidebarOpen={setSidebarOpen}
			>
				{form => {
					const topicListProps = {
						topics,
						channels: topicCategories,
						form,
						groupByCategory,
						showCategories: !category && !groupByCategory,
						emptyTitle: hasNoChannels
							? 'No channels yet'
							: filter === 'unread'
							? 'No unread threads'
							: category
							? 'No threads in this channel yet'
							: 'No threads yet',
						emptyDescription: hasNoChannels
							? 'Create a channel to start discussions with your choir.'
							: filter === 'unread'
							? 'You are all caught up.'
							: category
							? 'Start the first thread in this channel.'
							: 'Start a thread and invite your choir to join in.',
						emptyIcon: hasNoChannels ? 'hashtag' : 'comments',
						emptyHref: hasNoChannels
							? canManageCategories
								? route('forum.categories.create')
								: null
							: canCreateTopic
							? category
								? route('forum.categories.topics.create', { forum_category: category.id })
								: route('forum.topics.create')
							: null,
						emptyActionLabel: hasNoChannels
							? 'Add channel'
							: category
							? 'Start a thread'
							: 'Create a thread',
						emptyActionIcon: 'plus',
					};
					const sections = [
						{
							id: 'threads',
							column: 'main',
							title: 'Threads',
							hideTitleOnDesktop: true,
							headerBackgroundClassName: 'bg-gray-50',
							headerHorizontalPadding: 'px-4',
							content: (
								<div className="bg-white">
									<div className="hidden lg:block">
										<TopicList {...topicListProps} />
									</div>
									<div className="lg:hidden">
										<TopicListMobile {...topicListProps} />
									</div>
								</div>
							),
						},
						...sidebarSections,
						...pinnedPostSections,
						{
							id: 'channels',
							column: 'sidebar',
							title: 'Channels',
							headerBackgroundClassName: 'bg-gray-50',
							show: !category,
							headerHorizontalPadding: 'px-4',
							action: canManageCategories && (
								<ButtonLink
									href={route('forum.categories.index')}
									intent="secondary"
									weight="clear"
									size="sm"
								>
									<Icon icon="pencil" /> Edit
								</ButtonLink>
							),
							content: <ChannelsSidebarSection category={category} topicCategories={topicCategories} />,
						},
					];

					return (
						<SectionLayout
							sections={sections}
							layout={{
								className:
									'grid grid-cols-1 items-stretch lg:grid-cols-[minmax(0,1fr)_20rem] lg:divide-x lg:divide-gray-200',
								columns: [
									{ id: 'main', className: 'min-w-0' },
									{
										id: 'sidebar',
										className:
											'min-w-0 border-t border-gray-200 bg-white lg:border-l lg:border-t-0',
									},
								],
							}}
						/>
					);
				}}
			</ForumPageLayout>
			{deletingCategory && <DeleteChannelDialog category={deletingCategory} setCategory={setDeletingCategory} />}
		</>
	);
};
Index.layout = page => <TenantLayout children={page} />;

export default Index;
