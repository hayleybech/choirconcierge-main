import React from 'react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import useRoute from '../../../hooks/useRoute';
import ForumPageLayout from '../ForumPageLayout';
import TopicList from './TopicList';

const Following = ({ topics, filter = 'all', setSidebarOpen }) => {
	const { route } = useRoute();
	return (
		<>
			<AppHead title="Followed Threads" />
			<ForumPageLayout
				title="Followed Threads"
				description="Threads you follow, all in one place."
				activeTab="following"
				breadcrumbs={[{ name: 'Followed Threads', url: route('forum.following.index') }]}
				filter={filter}
				setSidebarOpen={setSidebarOpen}
			>
				<div className="mx-auto max-w-5xl">
					<TopicList
						topics={topics}
						emptyTitle={filter === 'unread' ? 'No unread threads' : 'No followed threads'}
						emptyDescription={
							filter === 'unread' ? 'You are all caught up.' : 'Follow a thread to keep it close at hand.'
						}
					/>
				</div>
			</ForumPageLayout>
		</>
	);
};

Following.layout = page => <TenantLayout children={page} />;

export default Following;
