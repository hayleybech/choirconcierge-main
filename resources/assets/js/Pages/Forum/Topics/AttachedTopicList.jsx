import React from 'react';
import { Link } from '@inertiajs/react';
import EmptyState from '../../../components/EmptyState';
import Icon from '../../../components/Icon';
import Tooltip from '../../../components/Tooltip';
import TableMobile, { TableMobileListItem } from '../../../components/Table/TableMobile';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';
import formatFullDateTime from '../formatFullDateTime';
import formatRelativeDate from '../formatRelativeDate';
import ReactionSummary from './ReactionSummary';
import TopicBodyPreview from './TopicBodyPreview';

const AttachedTopicList = ({ topics = [] }) => {
	const { route } = useRoute();

	if (topics.length === 0) {
		return (
			<div className="px-4 py-6">
				<EmptyState
					title="No threads yet"
					description="Start a thread and invite your choir to join in."
					icon="comments"
				/>
			</div>
		);
	}

	return (
		<div className="mb-20 pb-1">
			<TableMobile>
				{topics.map(topic => {
					const topicContent = (
						<div className="flex flex-col">
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
									{topic.is_pinned && (
										<span role="img" aria-label="Pinned thread" className="text-purple-700 w-full">
											<Icon icon="thumbtack" /> Pinned
										</span>
									)}
									<span className="flex gap-2 items-center">
										{topic.author_avatar_url && (
											<img
												src={topic.author_avatar_url}
												alt=""
												className="h-5 w-5 rounded-full object-cover"
											/>
										)}
										{topic.author_name && (
											<span className="text-gray-700">{topic.author_name}</span>
										)}
									</span>
									<span aria-hidden="true">
										<Icon icon="chevron-right" size="text-[10px]" className="text-gray-400" />
									</span>
									{topic.category_id && topic.category_title && (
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
									<Link
										href={route('forum.topics.show', { forum_topic: topic.id })}
										className={`min-w-0 truncate ${
											topic.is_unread ? 'font-semibold' : 'font-normal'
										} text-purple-800`}
									>
										{topic.title}
									</Link>
								</div>
							</div>
							{topic.body_html && <TopicBodyPreview content={topic.body_html} className="mt-1 pb-2" />}
							<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
								{topic.reactions?.length > 0 && <ReactionSummary reactions={topic.reactions} compact />}
								<span>
									{topic.replies_count ?? 0} {Number(topic.replies_count) === 1 ? 'reply' : 'replies'}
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
							className={`my-4 mx-6 border-l-2 bg-white ${
								topic.is_pinned ? 'border-purple-500' : topic.is_unread ? '' : ''
							}`}
						>
							<div className="min-w-0 px-4 py-4 sm:px-6">{topicContent}</div>
						</TableMobileListItem>
					);
				})}
			</TableMobile>
		</div>
	);
};

export default AttachedTopicList;
