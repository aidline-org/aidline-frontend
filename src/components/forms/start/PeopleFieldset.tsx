'use client';

import type { Verifier } from '@/lib/api';
import { fieldA11y } from '@/lib/formA11y';
import { shortAddress } from '@/lib/format';
import { isSelfVerification } from '@/lib/startCampaignForm';

import { FieldError } from './FieldError';

export function PeopleFieldset({
  beneficiary,
  onBeneficiaryChange,
  beneficiaryShare,
  onBeneficiaryShareChange,
  additionalBeneficiaries,
  onAdditionalBeneficiaryChange,
  onAddBeneficiary,
  onRemoveBeneficiary,
  verifier,
  onVerifierChange,
  verifiers,
  errors,
  address,
  token,
  onTokenChange,
  allowedTokens,
}: {
  beneficiary: string;
  onBeneficiaryChange: (value: string) => void;
  beneficiaryShare: string;
  onBeneficiaryShareChange: (value: string) => void;
  additionalBeneficiaries: { address: string; share: string }[];
  onAdditionalBeneficiaryChange: (index: number, field: 'address' | 'share', value: string) => void;
  onAddBeneficiary: () => void;
  onRemoveBeneficiary: (index: number) => void;
  verifier: string;
  onVerifierChange: (value: string) => void;
  verifiers: Verifier[];
  errors: Record<string, string>;
  address: string | null;
  token?: string;
  onTokenChange?: (value: string) => void;
  allowedTokens?: string[];
}) {
  const selfVerification = [
    beneficiary,
    ...additionalBeneficiaries.map((item) => item.address),
  ].some((item) => isSelfVerification(verifier, item, address));
  const split = additionalBeneficiaries.length > 0;

  return (
    <fieldset className="space-y-5">
      <legend className="kicker mb-4">4. Who gets paid and who checks</legend>
      <div>
        <label className="label" htmlFor="beneficiary">
          Beneficiary wallet
        </label>
        <input
          id="beneficiary"
          className="field figure text-sm"
          {...fieldA11y('beneficiary', errors, 'beneficiary-hint')}
          value={beneficiary}
          onChange={(e) => onBeneficiaryChange(e.target.value)}
          placeholder="G..."
        />
        <p className="hint" id="beneficiary-hint">
          Receives each milestone payout. Often the local organisation doing the work.
        </p>
        <FieldError field="beneficiary" errors={errors} />
      </div>
      {split && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="beneficiary-share-0">
                {shortAddress(beneficiary, 5)} share (%)
              </label>
              <input
                id="beneficiary-share-0"
                className="field figure"
                inputMode="decimal"
                aria-describedby={
                  errors['beneficiary-share-0'] ? 'beneficiary-share-0-error' : undefined
                }
                aria-invalid={Boolean(errors['beneficiary-share-0'])}
                value={beneficiaryShare}
                onChange={(e) => onBeneficiaryShareChange(e.target.value)}
              />
              {errors['beneficiary-share-0'] && (
                <p id="beneficiary-share-0-error" className="mt-1.5 text-[0.8125rem] text-danger">
                  {errors['beneficiary-share-0']}
                </p>
              )}
            </div>
          </div>
          {additionalBeneficiaries.map((item, index) => {
            const beneficiaryIndex = index + 1;
            const addressKey = `beneficiary-${beneficiaryIndex}`;
            const shareKey = `beneficiary-share-${beneficiaryIndex}`;
            return (
              <div key={index} className="grid gap-3 border-t border-rule pt-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor={addressKey}>
                    Beneficiary wallet {beneficiaryIndex + 1}
                  </label>
                  <input
                    id={addressKey}
                    aria-label={`Beneficiary wallet ${beneficiaryIndex + 1}`}
                    className="field figure text-sm"
                    {...fieldA11y(addressKey, errors)}
                    value={item.address}
                    onChange={(e) =>
                      onAdditionalBeneficiaryChange(index, 'address', e.target.value)
                    }
                    placeholder="G..."
                  />
                </div>
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <label className="label" htmlFor={shareKey}>
                      Share (%)
                    </label>
                    <input
                      id={shareKey}
                      aria-label={`Beneficiary ${beneficiaryIndex + 1} share (%)`}
                      className="field figure"
                      inputMode="decimal"
                      {...fieldA11y(shareKey, errors)}
                      value={item.share}
                      onChange={(e) =>
                        onAdditionalBeneficiaryChange(index, 'share', e.target.value)
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="link mb-3 text-sm"
                    onClick={() => onRemoveBeneficiary(index)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
          {errors.beneficiaries && (
            <p className="text-[0.8125rem] text-danger">{errors.beneficiaries}</p>
          )}
          <p className="hint">Shares must add up to exactly 100%.</p>
        </div>
      )}
      {!split && errors.beneficiaries && (
        <p className="text-[0.8125rem] text-danger">{errors.beneficiaries}</p>
      )}
      {additionalBeneficiaries.length < 9 && (
        <button type="button" className="link text-sm" onClick={onAddBeneficiary}>
          Add another beneficiary
        </button>
      )}
      <div>
        <label className="label" htmlFor="verifier">
          Verifier
        </label>
        <select
          id="verifier"
          className="field"
          {...fieldA11y('verifier', errors, 'verifier-hint')}
          value={verifier}
          onChange={(e) => onVerifierChange(e.target.value)}
        >
          {verifiers.map((v) => (
            <option key={v.address} value={v.address}>
              {v.orgName
                ? `${v.orgName}${v.country ? `, ${v.country}` : ''}`
                : shortAddress(v.address, 6)}
            </option>
          ))}
        </select>
        <p className="hint" id="verifier-hint">
          An independent organisation that confirms each milestone before money moves.
        </p>
        {selfVerification && (
          <p role="status" className="hint text-danger">
            This verifier is also a party to the campaign, so donors may see it as checking its own
            work.
          </p>
        )}
        <FieldError field="verifier" errors={errors} />
      </div>

      {onTokenChange && allowedTokens && (
        <div>
          <label className="label" htmlFor="donation-token">
            Donation token
          </label>
          <select
            id="donation-token"
            className="field font-mono text-sm"
            value={token ?? ''}
            onChange={(e) => onTokenChange(e.target.value)}
          >
            {allowedTokens.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <p className="hint" id="donation-token-hint">
            Only tokens allowed by the contract can be selected.
          </p>
        </div>
      )}
    </fieldset>
  );
}
