import React from 'react';

const ChannelName = ({ name, showHash = true }) => (
	<span className="inline-flex items-center gap-1 font-bold">
		{showHash && <span aria-hidden="true">#</span>}
		<span>{name}</span>
	</span>
);

export default ChannelName;
