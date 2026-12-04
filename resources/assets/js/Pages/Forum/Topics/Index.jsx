import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import SectionLayout from '../../../components/SectionLayout';
import useRoute from '../../../hooks/useRoute';
import ForumPageLayout from '../ForumPageLayout';
import DeleteChannelDialog from '../DeleteChannelDialog';
import ChannelSidebar from '../ChannelSidebar';
import Icon from '../../../components/Icon';
import TopicList from './TopicList';
import TopicListMobile from './TopicListMobile';
import ChannelName from '../ChannelName';
import Prose from '../../../components/Prose';
import ReactionSummary from './ReactionSummary';

const Index = ({
	category,
	topicCategories = [],
	topics = [],
	canCreateTopic,
	canManageCategories = false,
	filter = 'all',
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
						url: route('forum.categories.edit', { forum_category: category.id }),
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
					content: (
						<div className="p-4">
							<ChannelSidebar category={category} section="overview" />
						</div>
					),
					mobileContent: (
						<div className="p-4">
							<ChannelSidebar category={category} section="mobile" />
						</div>
					),
				},
				{
					id: 'channel-members',
					column: 'sidebar',
					title: 'Channel members',
					headerBackgroundClassName: 'bg-gray-50',
					headerHorizontalPadding: 'px-4',
					className: 'flex min-h-0 flex-1 flex-col',
					showOnMobile: false,
					content: (
						<div className="flex min-h-0 flex-1 flex-col p-4">
							<ChannelSidebar category={category} section="members" />
						</div>
					),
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
						content: (
							<section aria-label="Pinned post" className="p-4">
								<div className="flex items-start gap-2">
									<div className="min-w-0">
										<Link
											className="font-medium text-purple-800 hover:underline"
											href={route('forum.topics.show', { forum_topic: latestPinnedTopic.id })}
										>
											<span aria-hidden="true" className="mr-1 shrink-0 text-purple-700">
												<Icon icon="thumbtack" />
											</span>
											{latestPinnedTopic.title}
										</Link>
										{latestPinnedTopic.body_html && (
											<Prose
												content={latestPinnedTopic.body_html}
												className="mt-1 w-full min-w-0 max-w-full overflow-hidden text-xs text-gray-600"
											/>
										)}
										<div className="flex items-center gap-1 mt-1">
											{latestPinnedTopic.author_avatar_url && (
												<img
													src={latestPinnedTopic.author_avatar_url}
													alt=""
													className="h-5 w-5 rounded-full object-cover"
												/>
											)}
											<span className="text-xs text-gray-500">
												{latestPinnedTopic.author_name}
											</span>
											{latestPinnedTopic.category_id && latestPinnedTopic.category_title && (
												<div className="flex items-center">
													<Icon
														icon="chevron-right"
														size="text-[10px] w-4"
														className="text-gray-400"
													/>
													<Link
														className="block text-xs text-gray-600 hover:text-purple-700"
														href={route('forum.categories.topics.index', {
															forum_category: latestPinnedTopic.category_id,
														})}
													>
														<ChannelName
															name={latestPinnedTopic.category_title}
															colour={latestPinnedTopic.category_colour}
														/>
													</Link>
												</div>
											)}
										</div>
										<div className="mt-2 min-w-0">
											<ReactionSummary reactions={latestPinnedTopic.reactions} compact />
										</div>
									</div>
								</div>
							</section>
						),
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
				category={category}
				activeTab={view}
				filter={filter}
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
						emptyTitle:
							filter === 'unread'
								? 'No unread threads'
								: category
								? 'No threads in this channel yet'
								: 'No threads yet',
						emptyDescription:
							filter === 'unread'
								? 'You are all caught up.'
								: category
								? 'Start the first thread in this channel.'
								: 'Start a thread and invite your choir to join in.',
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
							content: (
								<section aria-label="Channels" className="p-4">
									{topicCategories.length > 0 ? (
										<ul className="space-y-6">
											{topicCategories.map((topicCategory, index) => {
												return (
													<li key={topicCategory.id}>
														<Link
															href={route('forum.categories.topics.index', {
																forum_category: topicCategory.id,
															})}
															aria-current={
																category?.id === topicCategory.id ? 'page' : undefined
															}
															className={`flex items-center justify-between gap-2 ${
																category?.id === topicCategory.id ? 'bg-purple-50' : ''
															}`}
														>
															<span className="text-sm gap-x-1 flex items-center hover:text-purple-600 font-bold">
																<ChannelName
																	name={topicCategory.title}
																	colour={topicCategory.colour}
																/>
															</span>
															<span className="shrink-0 text-xs text-gray-500">
																{topicCategory.topics_count ?? 0}{' '}
																{topicCategory.topics_count === 1
																	? 'thread'
																	: 'threads'}
															</span>
														</Link>
													</li>
												);
											})}
										</ul>
									) : (
										<p className="text-sm text-gray-500">No channels available.</p>
									)}
								</section>
							),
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
