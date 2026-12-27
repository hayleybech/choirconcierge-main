import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import FormSection from '../../components/FormSection';
import DetailToggle from '../../components/inputs/DetailToggle';
import useRoute from '../../hooks/useRoute';

const LabsSettings = ({ labs, accountRoute }) => {
	const [updatingLab, setUpdatingLab] = useState(null);
	const { route } = useRoute();

	const updateLab = (lab, enabled) => {
		setUpdatingLab(lab.key);
		router.put(
			String(route(`${accountRoute}.labs.${lab.key}.update`)),
			{ enabled },
			{
				preserveScroll: true,
				onFinish: () => setUpdatingLab(null),
			},
		);
	};

	return (
		<FormSection title="Labs" description="Try experimental features and opt in to the ones you want to use.">
			{labs.map(lab => (
				<div key={lab.key} className="sm:col-span-6">
					<DetailToggle
						label={lab.name}
						description={lab.description}
						value={lab.enabled}
						updateFn={enabled => updateLab(lab, enabled)}
						disabled={updatingLab === lab.key}
					/>
				</div>
			))}
		</FormSection>
	);
};

export default LabsSettings;