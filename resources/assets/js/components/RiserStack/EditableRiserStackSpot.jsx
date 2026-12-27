import React, {useCallback} from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import RiserStackSpot from './RiserStackSpot';

const EditableRiserStackSpot = ({
	spotId,
	dropData,
	draggableData,
	dragEnabled,
	spotLabel,
	...spotProps
}) => {
	const {
		attributes,
		listeners,
		setNodeRef: setDraggableNodeRef,
		isDragging,
	} = useDraggable({
		id: draggableData ? `riser-singer-${draggableData.singer.id}` : `${spotId}-empty`,
		data: draggableData ? {type: 'singer', ...draggableData} : undefined,
		disabled: !dragEnabled || !draggableData,
	});
	const {setNodeRef: setDroppableNodeRef, isOver} = useDroppable({
		id: spotId,
		data: dropData,
		disabled: !dragEnabled || Boolean(draggableData),
	});
	const setNodeRef = useCallback(node => {
		setDraggableNodeRef(node);
		setDroppableNodeRef(node);
	}, [setDraggableNodeRef, setDroppableNodeRef]);

	return (
		<RiserStackSpot
			{...spotProps}
			spotLabel={spotLabel}
			nodeRef={setNodeRef}
			dragAttributes={draggableData ? attributes : undefined}
			dragListeners={draggableData ? listeners : undefined}
			isDragging={isDragging}
			isOver={isOver}
		/>
	);
};

export default EditableRiserStackSpot;