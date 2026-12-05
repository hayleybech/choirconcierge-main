import React from 'react';
import { Link } from '@inertiajs/react';
import EmptyState from '../../../components/EmptyState';
import Icon from '../../../components/Icon';
import DateTag from '../../../components/DateTag';
import Prose from '../../../components/Prose';
import Tooltip from '../../../components/Tooltip';
import TableMobile, { TableMobileLink, TableMobileListItem } from '../../../components/Table/TableMobile';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';
import formatFullDateTime from '../formatFullDateTime';
import formatRelativeDate from '../formatRelativeDate';
import ReactionSummary from './ReactionSummary';
import TopicAttachable from './TopicAttachable';
import TopicBodyPreview from './TopicBodyPreview';

const TopicListMobile = ({
	topics = [],
	channels = [],
	showCategories = true,
	showAttachable = true,
	discussionLayout = false,
	groupByCategory = false,
	emptyTitle = 'No threads yet',
	emptyDescription = 'Start a thread and invite your choir to join in.',
}) => {
	const { route } = useRoute();

	if (topics.length === 0) {
		return (
			<div className="px-4 py-6">
				<EmptyState title={emptyTitle} description={emptyDescription} icon="comments" />
			</div>
		);
	}

	const topicGroups = groupByCategory
		? channels
				.map(channel => ({
					channel,
					topics: topics.filter(topic => String(topic.category_id) === String(channel.id)),
				}))
				.filter(group => group.topics.length > 0)
		: [{ channel: null, topics }];

	return (
		<TableMobile>
			{topicGroups.flatMap(({ channel, topics: groupTopics }) => [
				...(channel
					? [
							<TableMobileListItem key={`channel-${channel.id}`} className="bg-gray-50">
								<Link
									href={route('forum.categories.topics.index', { forum_category: channel.id })}
									className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6"
								>
									<ChannelName name={channel.title} colour={channel.colour} />
									<span className="shrink-0 text-xs text-gray-500">
										{channel.topics_count ?? groupTopics.length}{' '}
										{(channel.topics_count ?? groupTopics.length) === 1 ? 'thread' : 'threads'}
									</span>
								</Link>
							</TableMobileListItem>,
					  ]
					: []),
				...groupTopics.map(topic => {
					const topicContent = (
						<div className="flex flex-col">
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
									{topic.is_pinned && (
										<span role="img" aria-label="Pinned thread" className="text-purple-700 w-full">
											<Icon icon="thumbtack" /> Pinned
										</span>
									)}
									<span className="flex gap-1 items-center">
										{topic.author_avatar_url && (
											<img
												src={topic.author_avatar_url}
												alt=""
												className="h-5 w-5 rounded-full object-cover"
											/>
										)}
										{topic.author_name && <span>{topic.author_name}</span>}
									</span>
									<span aria-hidden="true">
										<Icon icon="chevron-right" size="text-[10px]" className="text-gray-400" />
									</span>
									{showCategories && topic.category_id && topic.category_title && (
										<ChannelName name={topic.category_title} colour={topic.category_colour} />
									)}
								</div>
								<div className="mt-1 flex min-w-0 items-center gap-2">
									{topic.is_unread && (
										<span
											role="img"
											aria-label="Unread thread"
											className="h-2 w-2 shrink-0 rounded-full bg-purple-600"
										/>
									)}
									{discussionLayout ? (
										<Link
											href={route('forum.topics.show', { forum_topic: topic.id })}
											className={`min-w-0 truncate ${
												topic.is_unread ? 'font-semibold' : 'font-normal'
											} text-purple-800`}
										>
											{topic.title}
										</Link>
									) : (
										<span
											className={`min-w-0 truncate ${
												topic.is_unread ? 'font-semibold' : 'font-normal'
											} text-purple-800`}
										>
											{topic.title}
										</span>
									)}
								</div>
							</div>
							{topic.body_html &&
								(discussionLayout ? (
									<TopicBodyPreview content={topic.body_html} className="mt-1 pb-2" />
								) : (
									<Prose
										content={topic.body_html}
										className="mt-1 pb-2 text-xs text-gray-600 [&>*:first-child]:line-clamp-2 [&>*:first-child]:whitespace-normal [&>*:not(:first-child)]:hidden"
									/>
								))}
							<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
								{topic.reactions?.length > 0 && <ReactionSummary reactions={topic.reactions} compact />}
								<span>
									{topic.replies_count ?? 0} {topic.replies_count === 1 ? 'reply' : 'replies'}
								</span>
								<Tooltip
									content={formatFullDateTime(topic.created_at)}
									triggerProps={{
										className: 'cursor-help border-0 bg-transparent p-0 text-inherit',
									}}
								>
									<time dateTime={topic.created_at}>
										Posted {formatRelativeDate(topic.created_at)}
									</time>
								</Tooltip>
							</div>
						</div>
					);

					return (
						<TableMobileListItem
							key={topic.id}
							className={topic.is_pinned ? 'bg-purple-50' : topic.is_unread ? '' : 'bg-white'}
						>
							{discussionLayout ? (
								<div className="min-w-0 px-4 py-4 sm:px-6">{topicContent}</div>
							) : (
								<TableMobileLink url={route('forum.topics.show', { forum_topic: topic.id })}>
									{topicContent}
								</TableMobileLink>
							)}
							{showAttachable && topic.attachable && (
								<div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 pb-3 text-xs text-gray-500 sm:px-6">
									<TopicAttachable attachable={topic.attachable} />
									{topic.attachable.type === 'event' && topic.attachable.start_date && (
										<DateTag
											date={topic.attachable.start_date}
											label=""
											className="inline-flex items-center"
										/>
									)}
								</div>
							)}
						</TableMobileListItem>
					);
				}),
			])}
		</TableMobile>
	);
};

export default TopicListMobile;
