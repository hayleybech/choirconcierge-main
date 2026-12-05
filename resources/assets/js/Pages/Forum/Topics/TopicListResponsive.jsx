import React from 'react';
import TopicList from './TopicList';
import TopicListMobile from './TopicListMobile';

const TopicListResponsive = ({ topics = [], showAttachable = true, discussionLayout = false }) => (
	<>
		<div className="hidden lg:block">
			<TopicList topics={topics} showAttachable={showAttachable} discussionLayout={discussionLayout} />
		</div>
		<div className="lg:hidden">
			<TopicListMobile topics={topics} showAttachable={showAttachable} discussionLayout={discussionLayout} />
		</div>
	</>
);

export default TopicListResponsive;
