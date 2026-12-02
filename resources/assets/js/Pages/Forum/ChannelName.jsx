import React from 'react';

const ChannelName = ({ name }) => (
	<span className="inline-flex items-center gap-1 font-bold">
		<span aria-hidden="true">#</span>
		<span>{name}</span>
	</span>
);

export default ChannelName;
