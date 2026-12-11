import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import Button from './inputs/ButtonV2';

const ScrollableTabList = ({ as: List = 'div', children, className = '', ...props }) => {
	const listRef = useRef(null);
	const [canScrollForward, setCanScrollForward] = useState(false);
	const [canScrollBackward, setCanScrollBackward] = useState(false);

	const updateScrollControl = useCallback(() => {
		const list = listRef.current;

		if (list) {
			const maxScrollLeft = list.scrollWidth - list.clientWidth;
			setCanScrollBackward(maxScrollLeft > 0 && list.scrollLeft > 1);
			setCanScrollForward(maxScrollLeft > 0 && list.scrollLeft < maxScrollLeft - 1);
		}
	}, []);

	useEffect(() => {
		const list = listRef.current;

		if (!list) {
			return undefined;
		}

		const resizeObserver = new ResizeObserver(updateScrollControl);
		resizeObserver.observe(list);
		Array.from(list.children).forEach(child => resizeObserver.observe(child));
		list.addEventListener('scroll', updateScrollControl, { passive: true });
		window.addEventListener('resize', updateScrollControl);
		updateScrollControl();

		return () => {
			resizeObserver.disconnect();
			list.removeEventListener('scroll', updateScrollControl);
			window.removeEventListener('resize', updateScrollControl);
		};
	}, [children, updateScrollControl]);

	return (
		<div className="relative">
			<List {...props} ref={listRef} className={`${className} overflow-x-auto`}>
				{children}
			</List>
			{canScrollBackward && (
				<Button
					intent="secondary"
					className="absolute left-2 top-1/2 z-10 flex h-5 w-5 -translate-y-1/2 items-center justify-center shadow-md"
					aria-label="Scroll tabs to the left"
					aria-controls={props.id}
					onClick={() => {
						const list = listRef.current;

						if (list) {
							list.scrollBy({ left: -Math.max(list.clientWidth * 0.8, 1), behavior: 'smooth' });
						}
					}}
				>
					<span aria-hidden="true">
						<Icon icon="chevron-left" />
					</span>
				</Button>
			)}
			{canScrollForward && (
				<Button
					intent="secondary"
					className="absolute right-2 top-1/2 z-10 flex h-5 w-5 -translate-y-1/2 items-center justify-center shadow-md"
					aria-label="Scroll tabs to the right"
					aria-controls={props.id}
					onClick={() => {
						const list = listRef.current;

						if (list) {
							list.scrollBy({ left: Math.max(list.clientWidth * 0.8, 1), behavior: 'smooth' });
						}
					}}
				>
					<span aria-hidden="true">
						<Icon icon="chevron-right" className="text-sm" />
					</span>
				</Button>
			)}
		</div>
	);
};

export default ScrollableTabList;
