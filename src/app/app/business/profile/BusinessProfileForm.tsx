"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { upsertBusinessProfileAction } from "@/modules/merchants/actions";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import type { Business, Location } from "@/types/database";

export function BusinessProfileForm({
  business,
  locations,
}: {
  business: Business | null;
  locations: Location[];
}) {
  const router = useRouter();
  const [name, setName] = useState(business?.name ?? "");
  const [description, setDescription] = useState(business?.description ?? "");
  const [primaryPhone, setPrimaryPhone] = useState(business?.primary_phone ?? "");
  const [whatsappPhone, setWhatsappPhone] = useState(business?.whatsapp_phone ?? "");
  const [businessEmail, setBusinessEmail] = useState(business?.business_email ?? "");
  const [hqLocationId, setHqLocationId] = useState(
    business?.headquarters_location_id ?? locations[0]?.id ?? ""
  );
  const [physicalAddress, setPhysicalAddress] = useState(business?.physical_address ?? "");
  const [coversAllUganda, setCoversAllUganda] = useState(business?.covers_all_uganda ?? false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const res = await upsertBusinessProfileAction({
      name,
      description,
      primary_phone: primaryPhone,
      whatsapp_phone: whatsappPhone || null,
      business_email: businessEmail,
      headquarters_location_id: hqLocationId,
      physical_address: physicalAddress,
      covers_all_uganda: coversAllUganda,
    });

    setLoading(false);
    if (!res.ok) {
      setMessage(res.error);
      return;
    }

    setMessage("Business profile saved successfully.");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{business ? "Edit Business Profile" : "Register Business Profile"}</CardTitle>
      </CardHeader>
      <CardContent>
        {message ? (
          <div className="mb-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]">
            {message}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="bname" required>Business Name</FieldLabel>
            <Input id="bname" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="bdesc" required>Business Description</FieldLabel>
            <Textarea id="bdesc" required value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="bphone" required>Primary Phone</FieldLabel>
              <Input id="bphone" required value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="bwphone">WhatsApp Phone</FieldLabel>
              <Input id="bwphone" value={whatsappPhone} onChange={(e) => setWhatsappPhone(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="bemail" required>Business Email</FieldLabel>
              <Input id="bemail" type="email" required value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="bhq" required>Headquarters District</FieldLabel>
              <Select id="bhq" required value={hqLocationId} onChange={(e) => setHqLocationId(e.target.value)}>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.region_name})
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="baddr" required>Physical Address</FieldLabel>
            <Input id="baddr" required value={physicalAddress} onChange={(e) => setPhysicalAddress(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={coversAllUganda}
              onChange={(e) => setCoversAllUganda(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            We deliver or operate nationwide across Uganda
          </label>
          <Button type="submit" loading={loading}>
            Save Business Profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
