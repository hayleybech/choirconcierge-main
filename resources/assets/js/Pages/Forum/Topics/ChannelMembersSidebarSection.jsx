import React from 'react';
import ChannelSidebar from '../ChannelSidebar';

const ChannelMembersSidebarSection = ({ category }) => (
	<div className="flex min-h-0 flex-1 flex-col p-4">
		<ChannelSidebar category={category} section="members" />
	</div>
);

export default ChannelMembersSidebarSection;
