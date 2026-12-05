import React from 'react';
import Icon from './Icon';

const SongStatusTag = ({ status, withLabel, compact = false, labelClassName = 'text-gray-500' }) => (
	<span className={compact ? 'space-x-0.5' : ''}>
		<Icon
			icon={status.icon}
			mr={!compact}
			className={`${compact ? 'text-[10px]' : 'text-sm'} ${status.textColour}`}
		/>
		{withLabel && (
			<span className={`${compact ? 'text-xs' : 'text-sm'} font-medium ${labelClassName} truncate`}>
				{status.title}
			</span>
		)}
	</span>
);

export default SongStatusTag;
