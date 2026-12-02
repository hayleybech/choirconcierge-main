import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import Prose from '../../../components/Prose';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';
import ForumPageLayout from '../ForumPageLayout';
import DeleteChannelDialog from '../DeleteChannelDialog';
import ChannelBadge from '../ChannelBadge';
import ChannelName from '../ChannelName';
import ChannelSidebar from '../ChannelSidebar';
import formatRelativeDate from '../formatRelativeDate';
import MemberLink from '../MemberLink';
import TopicList from './TopicList';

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
	groupByCategory = false,
	setSidebarOpen,
}) => {
	const { route } = useRoute();
	const [deletingCategory, setDeletingCategory] = useState(null);
	const latestPinnedTopic = topics.find(topic => topic.is_pinned);
	const actions = [
		...(canCreateTopic
			? [
					{
						label: category ? 'Start a thread' : 'Choose a channel',
						icon: 'plus',
						url: category
							? route('forum.categories.topics.create', { forum_category: category.id })
							: route('forum.categories.index'),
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
	const latestPinnedChannelIndex = topicCategories.findIndex(
		topicCategory => String(topicCategory.id) === String(latestPinnedTopic?.category_id)
	);

	return (
		<>
			<AppHead title={category ? `# ${category.title}` : 'Threads'} />
			<ForumPageLayout
				title={category ? <ChannelName name={category.title} /> : 'Threads'}
				description={
					category ? 'Threads in this channel.' : 'Browse the latest threads from channels you can access.'
				}
				breadcrumbs={
					category
						? [
								{
									name: `# ${category.title}`,
									url: route('forum.categories.topics.index', { forum_category: category.id }),
								},
						  ]
						: []
				}
				category={category}
				activeTab={view}
				filter={filter}
				sort={sort}
				sortDir={sortDir}
				flushContent
				actions={actions}
				setSidebarOpen={setSidebarOpen}
			>
				{form => (
					<div className="grid grid-cols-1 items-start lg:grid-cols-[minmax(0,1fr)_20rem] items-stretch">
						<div className="min-w-0 space-y-5">
							<TopicList
								topics={topics}
								channels={topicCategories}
								form={form}
								groupByCategory={groupByCategory}
								showCategories={!groupByCategory}
								emptyTitle={
									filter === 'unread'
										? 'No unread threads'
										: category
										? 'No threads in this channel yet'
										: 'No threads yet'
								}
								emptyDescription={
									filter === 'unread'
										? 'You are all caught up.'
										: category
										? 'Start the first thread in this channel.'
										: 'Start a thread and invite your choir to join in.'
								}
							/>
						</div>

						<aside className="space-y-5 p-4 bg-white border-l border-t border-gray-100">
							{category && <ChannelSidebar category={category} />}
							<section
								aria-label="Latest pinned thread"
								className={`rounded-lg border p-5 shadow-sm ${
									latestPinnedTopic ? 'border-purple-300 bg-purple-50' : 'border-gray-200 bg-white'
								}`}
							>
								{latestPinnedTopic ? (
									<div className="space-y-2">
										<div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
											{latestPinnedTopic.author_avatar_url && (
												<img
													src={latestPinnedTopic.author_avatar_url}
													alt=""
													className="h-6 w-6 rounded-full object-cover"
												/>
											)}
											<MemberLink
												membershipId={latestPinnedTopic.author_membership_id}
												className="font-medium"
											>
												{latestPinnedTopic.author_name}
											</MemberLink>
											{latestPinnedTopic.category_title && (
												<>
													<span aria-hidden="true">
														<Icon
															icon="chevron-right"
															size="text-[10px]"
															className="text-gray-400"
														/>
													</span>
													<Link
														href={route('forum.categories.topics.index', {
															forum_category: latestPinnedTopic.category_id,
														})}
													>
														<ChannelBadge
															name={latestPinnedTopic.category_title}
															colourIndex={latestPinnedChannelIndex}
														/>
													</Link>
												</>
											)}
										</div>
										<Link
											href={route('forum.topics.show', { forum_topic: latestPinnedTopic.id })}
											className={`flex items-start gap-2 ${
												latestPinnedTopic.is_unread ? 'font-semibold' : 'font-normal'
											} text-purple-700 hover:text-purple-900`}
										>
											<Icon icon="thumbtack" className="mt-0.5 shrink-0 text-purple-700" />
											<span>{latestPinnedTopic.title}</span>
										</Link>
										{latestPinnedTopic.body_html && (
											<Prose
												content={latestPinnedTopic.body_html}
												className="line-clamp-3 text-sm text-gray-600"
											/>
										)}
										<time dateTime={latestPinnedTopic.created_at} className="text-xs text-gray-500">
											{formatRelativeDate(latestPinnedTopic.created_at)}
										</time>
									</div>
								) : (
									<p className="text-sm text-gray-500">No pinned threads yet.</p>
								)}
							</section>

							<section className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
								<h2 className="mb-3 text-base font-semibold text-gray-900">Channels</h2>
								{topicCategories.length > 0 ? (
									<ul className="space-y-2">
										{topicCategories.map((topicCategory, channelIndex) => (
											<li key={topicCategory.id}>
												<Link
													href={route('forum.categories.topics.index', {
														forum_category: topicCategory.id,
													})}
													aria-current={
														category?.id === topicCategory.id ? 'page' : undefined
													}
													className={`flex items-center justify-between gap-2 rounded px-2 py-2 ${
														category?.id === topicCategory.id
															? 'bg-purple-50 ring-2 ring-purple-300 ring-offset-1'
															: ''
													}`}
												>
													<ChannelBadge
														name={topicCategory.title}
														colourIndex={channelIndex}
													/>
													<span className="shrink-0 text-xs text-gray-500">
														{topicCategory.topics_count ?? 0}{' '}
														{topicCategory.topics_count === 1 ? 'thread' : 'threads'}
													</span>
												</Link>
											</li>
										))}
									</ul>
								) : (
									<p className="text-sm text-gray-500">No channels available.</p>
								)}
							</section>
						</aside>
					</div>
				)}
			</ForumPageLayout>
			{deletingCategory && <DeleteChannelDialog category={deletingCategory} setCategory={setDeletingCategory} />}
		</>
	);
};
Index.layout = page => <TenantLayout children={page} />;

export default Index;
