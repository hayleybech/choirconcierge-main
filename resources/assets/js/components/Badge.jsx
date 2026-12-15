import React from 'react';
 
const Badge = ({ colour = 'bg-gray-200', display = 'inline-flex', rounded = 'rounded', children, compact = false }) => {
	const textColourDefault = colour.includes('text-') ? '' : 'text-gray-800';

	return (
		<span
			className={`${display} items-center ${
				compact ? 'px-1 py-0 text-xs' : 'px-2 py-0.5 text-sm'
			} ${rounded} font-medium ${textColourDefault} ${colour}`}
		>
			{children}
		</span>
	);
}

export default Badge;