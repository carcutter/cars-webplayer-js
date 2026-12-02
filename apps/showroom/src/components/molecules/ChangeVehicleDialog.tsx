import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useAppContext } from "../../AppContext";
import { DEFAULT_CATEGORIES_FILTER } from "../../const/webplayer";
import { toCustomerToken } from "../../utils/customer";
import { Button } from "../ui/Button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/Dialog";
import { Input } from "../ui/Input";
import { Label } from "../ui/Label";

const ChangeVehicleDialog: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  const { customer, setCustomer, id, setId, setCategoriesFilter } =
    useAppContext();
  const { t } = useTranslation();

  const [isOpen, setIsOpen] = useState(false);
  const [formCustomer, setFormCustomer] = useState(customer);
  const [formId, setFormId] = useState(id);

  const onOpenChange = (open: boolean) => {
    // The form starts from the vehicle shown
    if (open) {
      setFormCustomer(customer);
      setFormId(id);
    }

    setIsOpen(open);
  };

  const trimmedCustomer = formCustomer.trim();
  const trimmedId = formId.trim();
  const canSubmit =
    !!trimmedCustomer &&
    !!trimmedId &&
    (toCustomerToken(trimmedCustomer) !== customer || trimmedId !== id);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!canSubmit) {
      return;
    }

    setCustomer(toCustomerToken(trimmedCustomer));
    setId(trimmedId);
    // Another composition has other categories: a filter of these would hide all
    setCategoriesFilter(DEFAULT_CATEGORIES_FILTER);
    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <form className="grid gap-4" onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>
              {t("changeVehicle.title", "Change vehicle")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "changeVehicle.subtitle",
                "Load another vehicle into the showroom."
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="customer">
                {t("changeVehicle.fields.customer", "Customer")}
              </Label>
              <Input
                id="customer"
                className="font-mono text-[13px]"
                placeholder={t(
                  "changeVehicle.placeholders.customer",
                  "Enter the customer token or ID"
                )}
                autoComplete="off"
                spellCheck={false}
                value={formCustomer}
                onChange={e => setFormCustomer(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="id">{t("changeVehicle.fields.id", "ID")}</Label>
              <Input
                id="id"
                placeholder={t(
                  "changeVehicle.placeholders.id",
                  "Enter the vehicle ID"
                )}
                autoComplete="off"
                value={formId}
                onChange={e => setFormId(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">
                {t("changeVehicle.actions.cancel", "Cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!canSubmit}>
              {t("changeVehicle.actions.apply", "Apply")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ChangeVehicleDialog;
