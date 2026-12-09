import React from 'react';
import LearningStatusDropdown from './LearningStatusDropdown';
import useRoute from '../../hooks/useRoute';

const MyLearningStatus = ({ song, size = 'md' }) => {
	const { route } = useRoute();
	const allowedStatuses = song.can?.update_song
		? ['not-started', 'assessment-ready', 'performance-ready']
		: ['not-started', 'assessment-ready'];

	return (
		<LearningStatusDropdown
			status={song.my_learning.status}
			allowedStatuses={allowedStatuses}
			href={route('songs.my-learning.update', { song })}
			method="post"
			size={size}
		/>
	);
};

export default MyLearningStatus;
