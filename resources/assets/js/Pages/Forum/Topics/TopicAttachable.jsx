import React from 'react';
import { Link } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';

const TopicAttachable = ({ attachable, linked = false, className = '' }) => {
	const { route } = useRoute();

	if (!attachable) {
		return null;
	}

	const icon = attachable.type === 'song' ? 'music' : 'calendar';
	const content = (
		<>
			<span role="img" aria-label={attachable.type === 'song' ? 'Song' : 'Event'}>
				<Icon icon={icon} className="shrink-0" />
			</span>
			<span>{attachable.title}</span>
		</>
	);
	const wrapperClassName = `inline-flex items-center gap-1 ${className}`;

	if (!linked) {
		return <span className={wrapperClassName}>{content}</span>;
	}

	const href =
		attachable.type === 'song'
			? route('songs.show', { song: attachable.id })
			: route('events.show', { event: attachable.id });

	return (
		<Link href={href} className={wrapperClassName}>
			{content}
		</Link>
	);
};

export default TopicAttachable;
