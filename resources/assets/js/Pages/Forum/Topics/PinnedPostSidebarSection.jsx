import React from 'react';
import { Link } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import Prose from '../../../components/Prose';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';
import ReactionSummary from './ReactionSummary';

const PinnedPostSidebarSection = ({ topic }) => {
	const { route } = useRoute();

	return (
		<section aria-label="Pinned post" className="p-4">
			<div className="flex items-start gap-2">
				<div className="min-w-0">
					<Link
						className="font-medium text-purple-800 hover:underline"
						href={route('forum.topics.show', { forum_topic: topic.id })}
					>
						<span aria-hidden="true" className="mr-1 shrink-0 text-purple-700">
							<Icon icon="thumbtack" />
						</span>
						{topic.title}
					</Link>
					{topic.body_html && (
						<Prose
							content={topic.body_html}
							className="mt-1 w-full min-w-0 max-w-full overflow-hidden text-xs text-gray-600"
						/>
					)}
					<div className="mt-1 flex items-center gap-1">
						{topic.author_avatar_url && (
							<img src={topic.author_avatar_url} alt="" className="h-5 w-5 rounded-full object-cover" />
						)}
						<span className="text-xs text-gray-500">{topic.author_name}</span>
						{topic.category_id && topic.category_title && (
							<div className="flex items-center">
								<Icon icon="chevron-right" size="text-[10px] w-4" className="text-gray-400" />
								<Link
									className="block text-xs text-gray-600 hover:text-purple-700"
									href={route('forum.categories.topics.index', {
										forum_category: topic.category_id,
									})}
								>
									<ChannelName name={topic.category_title} colour={topic.category_colour} />
								</Link>
							</div>
						)}
					</div>
					<div className="mt-2 min-w-0">
						<ReactionSummary reactions={topic.reactions} compact />
					</div>
				</div>
			</div>
		</section>
	);
};

export default PinnedPostSidebarSection;
