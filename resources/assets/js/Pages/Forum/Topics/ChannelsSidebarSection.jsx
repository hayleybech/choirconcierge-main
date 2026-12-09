import React from 'react';
import { Link } from '@inertiajs/react';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';

const ChannelsSidebarSection = ({ category, topicCategories }) => {
	const { route } = useRoute();

	return (
		<section aria-label="Channels" className="p-4">
			{topicCategories.length > 0 ? (
				<ul className="space-y-6">
					{topicCategories.map(topicCategory => (
						<li key={topicCategory.id}>
							<Link
								href={route('forum.categories.topics.index', {
									forum_category: topicCategory.id,
								})}
								aria-current={category?.id === topicCategory.id ? 'page' : undefined}
								className={`flex flex-col gap-1 ${
									category?.id === topicCategory.id ? 'bg-purple-50' : ''
								}`}
							>
								<span className="flex items-center justify-between gap-2">
									<span className="flex items-center gap-x-1 text-sm font-bold hover:text-purple-600">
										<ChannelName name={topicCategory.title} colour={topicCategory.colour} />
									</span>
									<span className="shrink-0 text-xs text-gray-500">
										{topicCategory.topics_count ?? 0}{' '}
										{topicCategory.topics_count === 1 ? 'thread' : 'threads'}
									</span>
								</span>
								{topicCategory.description && (
									<span className="break-words text-xs font-normal text-gray-500">
										{topicCategory.description}
									</span>
								)}
							</Link>
						</li>
					))}
				</ul>
			) : (
				<p className="text-sm text-gray-500">No channels available.</p>
			)}
		</section>
	);
};

export default ChannelsSidebarSection;
