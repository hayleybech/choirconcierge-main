import React from 'react';
import FormSection from '../../components/FormSection';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import Error from '../../components/inputs/Error';
import Help from '../../components/inputs/Help';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';

const RiserStackFormDetails = ({ data, setData, errors, ensembles }) => (
	<div className="mx-auto max-w-5xl px-8">
		<FormSection>
			<div className="sm:col-span-6">
				<Label label="Riser Stack Title" forInput="title" />
				<TextInput
					name="title"
					value={data.title}
					updateFn={value => setData('title', value)}
					hasErrors={!!errors.title}
				/>
				{errors.title && <Error>{errors.title}</Error>}
			</div>

			{ensembles.length > 1 && (
				<div className="sm:col-span-6">
					<fieldset className="rounded border border-purple-700 bg-purple-100 p-4">
						<legend className="contents text-base font-medium text-purple-600">Ensembles</legend>
						<Help>
							<div className="text-purple-700">
								Optional: If selected, only active members in these ensembles who also match the
								targeting criteria can view this song. With no ensembles selected, there is no
								ensemble restriction.
							</div>
						</Help>
						<CheckboxGroup
							name="ensembles"
							options={ensembles.map(ensemble => ({ id: ensemble.id, name: ensemble.name }))}
							value={data.ensembles}
							updateFn={value => setData('ensembles', value)}
						/>
						{(errors.ensembles || errors['ensembles.0']) && (
							<Error>{errors.ensembles || errors['ensembles.0']}</Error>
						)}
					</fieldset>
				</div>
			)}
		</FormSection>
	</div>
);

export default RiserStackFormDetails;
