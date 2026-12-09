import React from 'react';
import ChannelSidebar from '../ChannelSidebar';

const ChannelOverviewSidebarSection = ({ category, mobile = false }) => (
	<div className="p-4">
		<ChannelSidebar category={category} section={mobile ? 'mobile' : 'overview'} />
	</div>
);

export default ChannelOverviewSidebarSection;
