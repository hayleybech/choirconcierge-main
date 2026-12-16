import React from 'react';
import classNames from '../../classNames';

const RiserStackSpot = ({
	cx,
	cy,
	radius,
	enableTarget,
	onClick,
	editing,
	children,
	spotLabel,
	nodeRef,
	dragAttributes,
	dragListeners,
	isDragging,
	isOver,
}) => {
	return (
		<svg
			ref={nodeRef}
			x={cx - radius}
			y={cy - radius}
			width={radius * 2}
			height={radius * 2}
			aria-label={spotLabel}
			{...dragAttributes}
			{...dragListeners}
			className={classNames(
				'overflow-visible',
				'focus:outline-none',
				editing && (enableTarget || children) ? 'cursor-pointer' : '',
				isDragging && 'opacity-30'
			)}
		>
			{children || (
				<circle
					cx={radius}
					cy={radius}
					r={radius}
					style={
						enableTarget || isOver
							? {
									fill: 'var(--color-purple-400)',
									fillOpacity: 0.5,
									stroke: 'var(--color-purple-500)',
									strokeWidth: '2px',
							  }
							: {
									fill: 'var(--color-purple-400)',
									stroke: 'transparent',
									strokeWidth: '2px',
							  }
					}
					onClick={onClick}
				/>
			)}
		</svg>
	);
};

export default RiserStackSpot;
