import React, { useEffect, useRef, useState } from 'react';
import Prose from '../../../components/Prose';

const TopicBodyPreview = ({ content, className = '' }) => {
	const bodyRef = useRef(null);
	const [hasOverflow, setHasOverflow] = useState(false);
	const [isExpanded, setIsExpanded] = useState(false);

	useEffect(() => {
		if (isExpanded || !content) {
			return undefined;
		}

		const updateOverflow = () => {
			const prose = bodyRef.current?.firstElementChild;
			const firstChild = prose?.firstElementChild;

			setHasOverflow(
				(prose?.children.length ?? 0) > 1 ||
					(firstChild
						? firstChild.scrollHeight > firstChild.clientHeight + 1
						: (prose?.scrollHeight ?? 0) > (prose?.clientHeight ?? 0) + 1)
			);
		};

		updateOverflow();
		window.addEventListener('resize', updateOverflow);

		const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateOverflow);
		if (bodyRef.current && resizeObserver) {
			resizeObserver.observe(bodyRef.current);
		}

		return () => {
			window.removeEventListener('resize', updateOverflow);
			resizeObserver?.disconnect();
		};
	}, [content, isExpanded]);

	if (!content) {
		return null;
	}

	return (
		<div>
			<div ref={bodyRef}>
				<Prose
					content={content}
					className={`w-full min-w-0 max-w-full overflow-hidden text-xs text-gray-600 ${
						isExpanded
							? ''
							: '[&>*:first-child]:whitespace-normal [&>*:first-child]:line-clamp-2 [&>*:not(:first-child)]:hidden'
					} ${className}`}
				/>
			</div>
			{hasOverflow && (
				<button
					type="button"
					className="mt-1 text-xs font-medium text-purple-700 underline hover:text-purple-900"
					aria-expanded={isExpanded}
					onClick={() => setIsExpanded(expanded => !expanded)}
				>
					{isExpanded ? 'Show less' : 'Show more'}
				</button>
			)}
		</div>
	);
};

export default TopicBodyPreview;
