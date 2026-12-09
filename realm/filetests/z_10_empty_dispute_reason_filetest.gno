// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_10_empty_dispute_reason
package z_10_empty_dispute_reason

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 500}})
	id := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")
	vaultflow.RaiseDispute(cross(cur), id, "   ")
}

// Error:
// vaultflow: dispute reason cannot be empty
